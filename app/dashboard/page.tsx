import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "../home/require-user";
import { getCourseBySectionId, type Course } from "../home/course-data";
import SignOutButton from "../home/sign-out-button";
import { demoPassCount, fullPoints, passThreshold } from "../exam/demo-awards";
import Overview from "./overview";
import "./dashboard.css";

export const instant = false;
export const metadata = { title: "แดชบอร์ดอาจารย์ | IPASS" };

export default async function DashboardPage() {
  const user = await requireUser();
  if (user.role !== "INSTRUCTOR") redirect("/home");

  const courses = ["cpe201-sec1", "cpe101-lab2", "cpe301-sec1"]
    .map(getCourseBySectionId)
    .filter((course): course is Course => course !== undefined);
  const passed = process.env.NODE_ENV === "development" ? await demoPassCount() : null;

  return (
    <main className="teacher-board">
      <header>
        <b><span aria-hidden="true">&lt;/&gt;</span> IPASS</b>
        <nav aria-label="บัญชีอาจารย์">
          <div><strong>{user.name}</strong><small>{user.email}</small></div>
          <SignOutButton />
        </nav>
      </header>
      <section className="teacher-hero">
        <div>
          <small>โหมดตัวอย่าง · ภาคเรียน 1/2569</small>
          <h1>แดชบอร์ดอาจารย์</h1>
          <p>โจทย์ทดลอง · ผลรวมของสองจำนวน</p>
        </div>
        {passed !== null && <Link href="/exam">เปิดหน้าโจทย์ ↗</Link>}
      </section>
      <dl className="teacher-stats">
        <div><dt>คะแนนเต็ม</dt><dd>{fullPoints}</dd></div>
        <div><dt>เกณฑ์ผ่าน</dt><dd>{passThreshold()}%</dd></div>
        <div><dt>บัญชีที่ผ่านในรอบทดลอง</dt><dd>{passed ?? "—"}</dd></div>
      </dl>
      <Overview courses={courses} />
    </main>
  );
}
