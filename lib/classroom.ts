import "server-only";
import { createHmac } from "node:crypto";
import { callSupabaseRpc } from "./supabase";

export type Actor = {
  id: string;
  email: string;
};

export type ClassroomRpcAction =
  | "board"
  | "save"
  | "courses"
  | "exam"
  | "finish";

/**
 * เรียก Supabase RPC กลางของระบบห้องเรียน (ipass_classroom_v1)
 * โดยส่งรหัสยืนยัน HMAC จาก NEXTAUTH_SECRET เพื่อให้ฝั่ง Postgres มั่นใจว่าคำขอมาจากเซิร์ฟเวอร์จริง
 */
export function classroomRpc<T>(
  actor: Actor,
  action: ClassroomRpcAction,
  data: object = {},
): Promise<T> {
  const secretKey = process.env.NEXTAUTH_SECRET;
  const userId = Number(actor.id);

  if (!secretKey || !Number.isSafeInteger(userId) || userId < 1) {
    throw new Error("Invalid classroom session");
  }

  // สร้างรหัสยืนยันเฉพาะฝั่งเซิร์ฟเวอร์ (ไม่ส่งออกไปยังเบราว์เซอร์)
  const serverProof = createHmac("sha256", secretKey)
    .update("ipass:classroom:v1")
    .digest("hex");

  return callSupabaseRpc<T>("ipass_classroom_v1", {
    p_proof: serverProof,
    p_user: userId,
    p_email: actor.email,
    p_action: action,
    p_data: data,
  });
}

/**
 * สร้างรหัสเข้าร่วมรายวิชาจาก course_id พร้อมลายเซ็น HMAC
 * เพื่อป้องกันไม่ให้เดาเลข course_id แล้วเข้าวิชาโดยไม่ได้รับอนุญาต
 */
export function joinCode(courseId: number): string {
  const secretKey = process.env.NEXTAUTH_SECRET;
  if (!secretKey) {
    throw new Error("Missing NEXTAUTH_SECRET");
  }

  const signature = createHmac("sha256", secretKey)
    .update(`course:database:${courseId}`)
    .digest("hex")
    .slice(0, 12);

  return `${courseId.toString(36)}-${signature}`.toUpperCase();
}
