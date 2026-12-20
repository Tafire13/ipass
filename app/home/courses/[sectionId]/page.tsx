import Link from "next/link";
import { notFound } from "next/navigation";
import ClassroomFrame from "../../classroom-frame";
import CourseExams from "../../course-exams";
import { studentCourses } from "../../../../lib/student-courses";
import { requireUser } from "../../require-user";

export const instant = false;

type CoursePageProps = {
  params: Promise<{ sectionId: string }>;
};

export default async function CoursePage({ params }: CoursePageProps) {
  const user = await requireUser();
  const { sectionId } = await params;

  const listing = await studentCourses(user).catch(() => null);
  if (!listing) {
    return (
      <ClassroomFrame user={user}>
        <div className="exam-empty">
          <h1>โหลดรายวิชาไม่ได้</h1>
          <p>
            กรุณาลองอีกครั้ง หรือติดต่อผู้ดูแลเพื่อตรวจสอบการเชื่อมต่อระบบห้องเรียน
          </p>
          <Link href="/home">กลับหน้าวิชาของฉัน</Link>
        </div>
      </ClassroomFrame>
    );
  }

  const course = listing.courses.find((item) => item.sectionId === sectionId);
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
          <span className="course-detail-code">{course.courseCode}</span>
          <span className="course-detail-badge">
            ภาคเรียน {course.semester}/{course.academicYear}
          </span>
        </div>
        <h1>{course.title}</h1>
        {course.description && (
          <p className="course-detail-description">{course.description}</p>
        )}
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
          <p className="exam-eyebrow">
            <span aria-hidden="true" />
            รายการสอบ
          </p>
          <h2>การสอบในวิชานี้</h2>
        </div>
        <span className="course-exam-count">{course.exams.length} รายการ</span>
      </div>

      {course.exams.length > 0 ? (
        <CourseExams sectionId={sectionId} exams={course.exams} />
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
      <path
        d="M3.5 13c.4-2.3 2.1-3.6 4.5-3.6s4.1 1.3 4.5 3.6"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ExamIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <rect
        x="3.5"
        y="2.5"
        width="9"
        height="11"
        rx="1.8"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <path
        d="M6 5.5h4M6 8h4M6 10.5h2.5"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}
