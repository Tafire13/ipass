import type { Metadata } from "next";
import { requireUser } from "../home/require-user";
import ExamWorkspace from "./workspace";

export const metadata: Metadata = {
  title: "กำลังทำข้อสอบ | IPASS",
  description: "หน้าทำข้อสอบเขียนโปรแกรม IPASS",
};

export default async function ExamPage() {
  await requireUser();
  return <ExamWorkspace />;
}
