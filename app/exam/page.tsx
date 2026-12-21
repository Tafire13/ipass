import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { accessExam, publicPaper } from "../../lib/live-exam";
import { requireUser } from "../home/require-user";
import LiveWorkspace from "./live-workspace";

export const metadata: Metadata = {
  title: "กำลังทำข้อสอบ | IPASS",
  description: "หน้าทำข้อสอบเขียนโปรแกรม IPASS",
};

type ExamPageProps = {
  searchParams: Promise<{ section?: string; exam?: string }>;
};

export default async function ExamPage({ searchParams }: ExamPageProps) {
  const user = await requireUser();
  const { section, exam } = await searchParams;

  if (typeof section !== "string" || typeof exam !== "string") {
    redirect(user.role === "INSTRUCTOR" ? "/dashboard" : "/home");
  }

  const examId = Number(exam);
  const result = await accessExam(user, section, examId).catch(() => null);

  if (!result || result.paper.questions.length === 0) {
    return (
      <main style={{ padding: 40 }}>
        <h1>ยังเข้าทำข้อสอบไม่ได้</h1>
        <p>ตรวจสอบเวลาเปิดสอบและสิทธิ์ในรายวิชา</p>
        <Link href="/home">กลับหน้าวิชาของฉัน</Link>
      </main>
    );
  }

  return (
    <LiveWorkspace
      key={`${user.id}-${section}-${examId}`}
      studentId={user.id}
      paper={publicPaper(result.paper)}
      section={section}
      exam={examId}
      now={result.now}
    />
  );
}
