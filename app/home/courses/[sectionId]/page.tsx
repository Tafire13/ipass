import Link from "next/link";
import { notFound } from "next/navigation";
import ClassroomFrame from "../../classroom-frame";
import CourseExams from "../../course-exams";
import { getCourseForStudent } from "../../course-data";
import { getDemoEnrolledSectionIds } from "../../demo-enrollment";
import { requireUser } from "../../require-user";

export const instant = false;

export default async function CoursePage({
  params,
}: {
  params: Promise<{ sectionId: string }>;
}) {
  const user = await requireUser();
  const { sectionId } = await params;
  const joinedSectionIds = await getDemoEnrolledSectionIds();
  const course = getCourseForStudent(sectionId, joinedSectionIds);

  if (!course) {
    notFound();
  }

  return (
    <ClassroomFrame user={user}>
      <Link href="/home" className="course-back">
        <span aria-hidden="true">←</span>
        วิชาของฉัน
      </Link>

      <header className={`course-detail-hero course-card-${course.accent}`}>
        <div className="course-detail-topline">
          <span className="course-detail-code">{course.courseCode} · {course.sectionCode}</span>
          <span className="course-detail-badge">ปีการศึกษา {course.academicYear}/{course.semester}</span>
        </div>
        <h1>{course.title}</h1>
        <p className="course-detail-description">{course.description}</p>
        <div className="course-detail-meta">
          <span>
            <TeacherIcon />
            {course.teacher}
          </span>
          <span>
            <ExamIcon />
            {course.exams.length} การสอบ
          </span>
        </div>
      </header>

      <div className="course-exam-heading">
        <div>
          <p className="exam-eyebrow"><span aria-hidden="true" />รายการสอบ</p>
          <h2>การสอบในวิชานี้</h2>
        </div>
        <span className="course-exam-count">{course.exams.length} รายการ</span>
      </div>

      {course.exams.length > 0 ? (
        <CourseExams exams={course.exams} />
      ) : (
        <div className="exam-empty course-empty">
          <span className="course-empty-icon" aria-hidden="true">
            <ExamIcon />
          </span>
          <p>อาจารย์ยังไม่เปิดสอบในวิชานี้</p>
          <small>รายการสอบจะแสดงเมื่ออาจารย์ผู้สอนเพิ่มการสอบ</small>
        </div>
      )}
    </ClassroomFrame>
  );
}

function TeacherIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="5.2" r="2.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3.5 13c.4-2.3 2.1-3.6 4.5-3.6s4.1 1.3 4.5 3.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function ExamIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect x="3.5" y="2.5" width="9" height="11" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
      <path d="M6 5.5h4M6 8h4M6 10.5h2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}
