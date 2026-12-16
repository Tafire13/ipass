import "server-only";
import { createHmac } from "node:crypto";
import { callSupabaseRpc } from "./supabase";

export type Actor = { id: string; email: string };
export function classroomRpc<T>(
  actor: Actor,
  action: "board" | "save" | "courses" | "exam" | "finish",
  data: object = {},
) {
  const key = process.env.NEXTAUTH_SECRET;
  if (!key || !Number.isSafeInteger(+actor.id) || +actor.id < 1)
    throw Error("Invalid classroom session");
  // The browser never receives this domain-separated credential or raw RPC responses.
  const proof = createHmac("sha256", key)
    .update("ipass:classroom:v1")
    .digest("hex");
  return callSupabaseRpc<T>("ipass_classroom_v1", {
    p_proof: proof,
    p_user: +actor.id,
    p_email: actor.email,
    p_action: action,
    p_data: data,
  });
}
// Course IDs identify records. The signature makes knowing an ID insufficient to join.
export function joinCode(id: number) {
  const key = process.env.NEXTAUTH_SECRET;
  if (!key) throw new Error("Missing NEXTAUTH_SECRET");
  const tag = createHmac("sha256", key)
    .update("course:database:" + id)
    .digest("hex")
    .slice(0, 12);
  return (id.toString(36) + "-" + tag).toUpperCase();
}
