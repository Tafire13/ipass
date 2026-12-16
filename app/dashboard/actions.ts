"use server";

import { mutation, type Change } from "./model";
import { BoardError, instructorBoard } from "./store";

export async function saveBoard(revision: string, input: Change) {
  const parsed = mutation.safeParse(input);
  if (!parsed.success) {
    const field = parsed.error.issues[0].path[1];
    return {
      error:
        field === "emails" || parsed.error.issues[0].path[0] === "email"
          ? "กรุณาใช้อีเมล @msu.ac.th เท่านั้น"
          : "ตรวจข้อมูลที่จำเป็น วันที่ ภาษา และค่าคะแนนอีกครั้ง",
    };
  }
  try {
    return { board: await instructorBoard({ change: parsed.data, revision }) };
  } catch (error) {
    if (error instanceof BoardError) return { error: error.message };
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "23505") return { error: "รหัสหรือรายการซ้ำในระบบ" };
    if (code === "40001" || code === "EEXIST")
      return { error: "มีการบันทึกพร้อมกัน กรุณาโหลดใหม่" };
    return { error: "บันทึกไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่" };
  }
}
