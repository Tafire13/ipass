import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "../home/require-user";
import ClassroomFrame from "../home/classroom-frame";
import { BoardError, instructorBoard } from "./store";
import Workspace from "./workspace";
import "./dashboard.css";

export const instant = false;
export const metadata = { title: "แดชบอร์ดอาจารย์ | IPASS" };

export default async function DashboardPage() {
  const user = await requireUser();
  if (user.role !== "INSTRUCTOR") redirect("/home");
  let board;
  try {
    board = await instructorBoard();
  } catch (err) {
    return (
      <ClassroomFrame user={user}>
        <div className="exam-empty">
          <h1>เปิดพื้นที่อาจารย์ไม่ได้</h1>
          <p>
            {err instanceof BoardError ? err.message : "เชื่อมต่อฐานข้อมูลไม่สำเร็จ"}
          </p>
          <Link href="/dashboard">ลองอีกครั้ง</Link>
        </div>
      </ClassroomFrame>
    );
  }
  return (
    <ClassroomFrame user={user}>
      <Workspace teacher={user.name} key={user.email} initial={board} />
    </ClassroomFrame>
  );
}
