import Link from "next/link";
import { redirect } from "next/navigation";
import ClassroomFrame from "./classroom-frame";
import CourseList from "./course-list";
import { studentCourses } from "../../lib/student-courses";
import { requireUser } from "./require-user";

export const instant = false;

export default async function HomePage() {
  const user = await requireUser();

  if (user.role === "INSTRUCTOR") {
    redirect("/dashboard");
  }

  const listing = await studentCourses(user).catch(() => null);

  if (!listing) {
    return (
      <ClassroomFrame user={user}>
        <div className="exam-empty">
          <h1>โหลดรายวิชาไม่ได้</h1>
          <p>
            กรุณาลองอีกครั้ง หรือติดต่อผู้ดูแลเพื่อตรวจสอบการเชื่อมต่อระบบห้องเรียน
          </p>
          <Link href="/home">ลองอีกครั้ง</Link>
        </div>
      </ClassroomFrame>
    );
  }

  return (
    <ClassroomFrame user={user}>
      <CourseList initialCourses={listing.courses} />
    </ClassroomFrame>
  );
}
