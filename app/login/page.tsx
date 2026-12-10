import type { Metadata } from "next";
import AuthPage from "../auth-page";
import { redirectSignedInUser } from "../auth-guard";

export const metadata: Metadata = {
  title: "เข้าสู่ระบบ · IPASS",
  description: "เข้าสู่ระบบ IPASS ระบบจัดสอบการเขียนโปรแกรมด้วย LLM และ AI",
};

export const instant = false;

export default async function LoginPage() {
  await redirectSignedInUser();

  return <AuthPage mode="login" />;
}
