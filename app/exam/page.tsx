import Link from "next/link";
import { redirect } from "next/navigation";
import { accessExam, publicPaper } from "../../lib/live-exam";
import LiveWorkspace from "./live-workspace";
import type { Metadata } from "next";
import { requireUser } from "../home/require-user";

export const metadata: Metadata = {
  title: "กำลังทำข้อสอบ | IPASS",
  description: "หน้าทำข้อสอบเขียนโปรแกรม IPASS",
};

export default async function ExamPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string; exam?: string }>;
}) {
  const user = await requireUser();
  const { section, exam } = await searchParams;
  if (typeof section !== "string" || typeof exam !== "string")
    redirect(user.role === "INSTRUCTOR" ? "/dashboard" : "/home");
  const result = await accessExam(user, section, Number(exam));
  if (!result?.paper.questions.length)
    return (
      <main style={{ padding: 40 }}>
        <h1>ยังเข้าทำข้อสอบไม่ได้</h1>
        <p>ตรวจสอบเวลาเปิดสอบและสิทธิ์ในรายวิชา</p>
        <Link href="/home">กลับหน้าวิชาของฉัน</Link>
      </main>
    );
  return (
    <LiveWorkspace
      paper={publicPaper(result.paper)}
      section={section}
      exam={Number(exam)}
      now={result.now}
    />
  );
}
