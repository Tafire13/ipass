"use server";

import { mutation, type Change } from "./model";
import { BoardError, instructorBoard } from "./store";

/**
 * Server Action สำหรับบันทึกการเปลี่ยนแปลงจากพื้นที่อาจารย์
 * (สร้างวิชา, เพิ่ม/ลบนิสิต, สร้าง/แก้/ลบโจทย์, สร้าง/แก้รอบสอบ)
 */
export async function saveBoard(revision: string, input: Change) {
  const parsed = mutation.safeParse(input);

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    const isEmailError =
      firstIssue.path[0] === "email" || firstIssue.path[1] === "emails";

    return {
      error: isEmailError
        ? "กรุณาใช้อีเมล @msu.ac.th เท่านั้น"
        : "ตรวจข้อมูลที่จำเป็น วันที่ ภาษา และค่าคะแนนอีกครั้ง",
    };
  }

  try {
    const updatedBoard = await instructorBoard({
      change: parsed.data,
      revision,
    });
    return { board: updatedBoard };
  } catch (error) {
    if (error instanceof BoardError) {
      return { error: error.message };
    }

    const errorCode = (error as NodeJS.ErrnoException).code;
    if (errorCode === "23505") {
      return { error: "รหัสหรือรายการซ้ำในระบบ" };
    }
    if (errorCode === "40001" || errorCode === "EEXIST") {
      return { error: "มีการบันทึกพร้อมกัน กรุณาโหลดใหม่" };
    }

    return { error: "บันทึกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่" };
  }
}
