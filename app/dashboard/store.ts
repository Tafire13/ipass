import "server-only";
import { getServerSession } from "next-auth";
import { createHash, randomBytes } from "node:crypto";
import { SupabaseRpcError } from "../../lib/supabase";
import { classroomRpc, joinCode } from "../../lib/classroom";
import { authOptions } from "../../auth";
import { validate, type Board, type Change, type Snapshot } from "./model";

export class BoardError extends Error {}

type Request = { change: Change; revision: string };
function snapshot(board: Board, account: string, request?: Request): Snapshot {
  const revision = createHash("sha256")
    .update(account)
    .update(JSON.stringify(board))
    .digest("hex");
  if (request) {
    if (request.revision !== revision)
      throw new BoardError("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนบันทึก");
    const error = validate(board, request.change);
    if (error) throw new BoardError(error);
  }
  const joinCodes = Object.fromEntries(
    board.courses.map((c) => [c.course_id, joinCode(c.course_id)]),
  );
  return { ...board, revision, joinCodes };
}

export async function instructorBoard(request?: Request): Promise<Snapshot> {
  const user = (await getServerSession(authOptions))?.user;
  if (!user?.id || !user.email || user.role !== "INSTRUCTOR")
    throw new BoardError("กรุณาเข้าสู่ระบบด้วยบัญชีอาจารย์");
  const account = user.id + ":" + user.email;
  const owner = Number(user.id);
  if (!Number.isSafeInteger(owner))
    throw new BoardError("กรุณาใช้บัญชีอาจารย์ในฐานข้อมูล");
  const actor = { id: user.id, email: user.email };
  type Response = { board: Board; version: string };
  try {
    const current = await classroomRpc<Response>(actor, "board");
    const before = snapshot(current.board, account, request);
    if (!request) return before;
    const change = request.change;
    const payload = (() => {
      if (change.kind !== "problem") return change;
      // Only the server assigns codes. Edits always use the persisted value.
      const problem_code = change.id
        ? current.board.problems.find((p) => p.problem_id === change.id)
            ?.problem_code
        : "P-" + randomBytes(6).toString("hex").toUpperCase();
      if (!problem_code) throw new BoardError("ไม่พบรหัสโจทย์เดิม");
      return { ...change, data: { ...change.data, problem_code } };
    })();
    const saved = await classroomRpc<Response>(actor, "save", {
      version: current.version,
      change: payload,
    });
    return snapshot(saved.board, account);
  } catch (error) {
    if (error instanceof SupabaseRpcError) {
      if (error.code === "board_changed")
        throw new BoardError("ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนบันทึก");
      if (error.code === "missing_student")
        throw new BoardError("ไม่พบบัญชีนักเรียนที่ใช้งานได้");
      if (error.code === "invalid_account" || error.code === "forbidden")
        throw new BoardError("ไม่มีสิทธิ์ใช้งานบัญชีนี้");
      if (error.status === 409) throw new BoardError("รหัสหรือรายการซ้ำในระบบ");
      if (error.status === 404 || error.code === "invalid_server_proof")
        throw new BoardError("กรุณาติดตั้ง SQL ของระบบห้องเรียนให้ตรงกับเซิร์ฟเวอร์");
    }
    throw error;
  }
}
