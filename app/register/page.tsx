import type { Metadata } from "next";
import AuthPage from "../auth-page";
import { redirectSignedInUser } from "../auth-guard";

export const metadata: Metadata = {
  title: "สร้างบัญชีใหม่ · IPASS",
  description: "สมัครบัญชี IPASS ด้วยรหัสนิสิตและอีเมลมหาวิทยาลัย",
};

export const instant = false;

export default async function RegisterPage() {
  await redirectSignedInUser();

  return <AuthPage mode="register" />;
}
