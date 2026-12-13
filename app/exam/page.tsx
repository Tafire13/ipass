import type { Metadata } from "next";
import { requireUser } from "../home/require-user";
import ExamWorkspace from "./workspace";
import { awardedPercent, fullPoints } from "./demo-awards";

export const metadata: Metadata = {
  title: "กำลังทำข้อสอบ | IPASS",
  description: "หน้าทำข้อสอบเขียนโปรแกรม IPASS",
};

export default async function ExamPage() {
  const user = await requireUser();
  const initialAward = await awardedPercent(user.email);
  return <ExamWorkspace initialAward={initialAward} points={fullPoints} />;
}
