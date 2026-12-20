import "server-only";
import { getServerSession } from "next-auth";
import { createHash, randomBytes } from "node:crypto";
import { SupabaseRpcError } from "../../lib/supabase";
import { classroomRpc, joinCode } from "../../lib/classroom";
import { authOptions } from "../../auth";
import { validate, type Board, type Change, type Snapshot } from "./model";

export class BoardError extends Error {}

type BoardMutationRequest = {
  change: Change;
  revision: string;
};

type BoardRpcResponse = {
  board: Board;
  version: string;
};

function createBoardSnapshot(
  board: Board,
  accountKey: string,
  request?: BoardMutationRequest,
): Snapshot {
  const revision = createHash("sha256")
    .update(accountKey)
    .update(JSON.stringify(board))
    .digest("hex");

  if (request) {
    if (request.revision !== revision) {
      throw new BoardError("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนบันทึก");
    }

    const validationError = validate(board, request.change);
    if (validationError) {
      throw new BoardError(validationError);
    }
  }

  const joinCodes: Record<number, string> = {};
  for (const course of board.courses) {
    joinCodes[course.course_id] = joinCode(course.course_id);
  }

  return {
    ...board,
    revision,
    joinCodes,
  };
}

/**
 * กำหนดรหัสโจทย์ฝั่งเซิร์ฟเวอร์เสมอ:
 * - โจทย์ใหม่: สุ่มรหัส P-XXXXXXXXXXXX
 * - แก้ไขโจทย์เดิม: คงรหัสเดิมจากฐานข้อมูล
 */
function buildSavePayload(board: Board, change: Change) {
  if (change.kind !== "problem") {
    return change;
  }

  let problemCode: string | undefined;
  if (change.id) {
    const existingProblem = board.problems.find(
      (problem) => problem.problem_id === change.id,
    );
    problemCode = existingProblem?.problem_code;
  } else {
    problemCode = `P-${randomBytes(6).toString("hex").toUpperCase()}`;
  }

  if (!problemCode) {
    throw new BoardError("ไม่พบรหัสโจทย์เดิม");
  }

  return {
    ...change,
    data: {
      ...change.data,
      problem_code: problemCode,
    },
  };
}

function mapSupabaseError(error: SupabaseRpcError): BoardError | null {
  if (error.code === "board_changed") {
    return new BoardError("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนบันทึก");
  }
  if (error.code === "missing_student") {
    return new BoardError("ไม่พบบัญชีนักเรียนที่ใช้งานได้");
  }
  if (error.code === "invalid_account" || error.code === "forbidden") {
    return new BoardError("ไม่มีสิทธิ์ใช้งานบัญชีนี้");
  }
  if (error.status === 409) {
    return new BoardError("รหัสหรือรายการซ้ำในระบบ");
  }
  if (error.status === 404 || error.code === "invalid_server_proof") {
    return new BoardError("กรุณาติดตั้ง SQL ของระบบห้องเรียนให้ตรงกับเซิร์ฟเวอร์");
  }
  return null;
}

/**
 * โหลดข้อมูลแดชบอร์ดอาจารย์ทั้งหมดจาก Supabase
 * และหากส่ง request เข้ามา จะตรวจสอบ revision + validate แล้วบันทึกการเปลี่ยนแปลงให้ทันที
 */
export async function instructorBoard(
  request?: BoardMutationRequest,
): Promise<Snapshot> {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (!user?.id || !user.email || user.role !== "INSTRUCTOR") {
    throw new BoardError("กรุณาเข้าสู่ระบบด้วยบัญชีอาจารย์");
  }

  const ownerId = Number(user.id);
  if (!Number.isSafeInteger(ownerId)) {
    throw new BoardError("กรุณาใช้บัญชีอาจารย์ในฐานข้อมูล");
  }

  const accountKey = `${user.id}:${user.email}`;
  const actor = { id: user.id, email: user.email };

  try {
    const current = await classroomRpc<BoardRpcResponse>(actor, "board");
    const currentSnapshot = createBoardSnapshot(
      current.board,
      accountKey,
      request,
    );

    if (!request) {
      return currentSnapshot;
    }

    const changePayload = buildSavePayload(current.board, request.change);
    const saved = await classroomRpc<BoardRpcResponse>(actor, "save", {
      version: current.version,
      change: changePayload,
    });

    return createBoardSnapshot(saved.board, accountKey);
  } catch (error) {
    if (error instanceof SupabaseRpcError) {
      const friendlyError = mapSupabaseError(error);
      if (friendlyError) {
        throw friendlyError;
      }
    }
    throw error;
  }
}
