import "server-only";
import type { TeachingCourse } from "../app/dashboard/model";
import type { Course, CourseExam } from "../app/home/course-data";
import { classroomRpc, joinCode } from "./classroom";

export type Student = {
  name?: string;
  id: string;
  email: string;
  role: string;
};
type Schedule = {
  exam_id: number;
  title: string;
  description: string | null;
  opens_at: string;
  closes_at: string;
};
type Listing = TeachingCourse & {
  course_id: number;
  teacher: string;
  exams: Schedule[];
};

function present(c: Listing, sectionId: string): Course {
  const [semester, academicYear] = c.semester.split("/");
  const date = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const clock = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  });
  const exams = c.exams
    .map((row): CourseExam => {
      const start = new Date(row.opens_at + "+07:00"),
        end = new Date(row.closes_at + "+07:00");
      const now = Date.now();
      return {
        id: String(row.exam_id),
        kind: "exam",
        tag: now < +start ? "กำลังจะมาถึง" : now >= +end ? "สิ้นสุดแล้ว" : "เปิดสอบ",
        code: c.course_code,
        title: row.title,
        description: row.description ?? "",
        date: date.format(start),
        time:
          clock.format(start) +
          " – " +
          (date.format(start) === date.format(end)
            ? ""
            : date.format(end) + " ") +
          clock.format(end),
        duration: Math.round((+end - +start) / 60000) + " นาที",
        dateValue: +start,
      };
    })
    .sort((a, b) => a.dateValue - b.dateValue);
  return {
    sectionId,
    courseCode: c.course_code,
    title: c.course_name,
    description: "",
    sectionCode: "",
    academicYear: academicYear ?? "",
    semester,
    teacher: c.teacher,
    accent: (["orange", "blue", "teal"] as const)[(c.course_id - 1) % 3],
    exams,
  };
}

export async function studentCourses(student: Student, code?: string) {
  const empty = { courses: [] as Course[], alreadyEnrolled: false };
  const id = Number(student.id);
  if (
    student.role !== "STUDENT" ||
    !Number.isSafeInteger(id) ||
    id <= 0 ||
    !student.email
  )
    return empty;
  if (code !== undefined && !/^[0-9A-Z]{1,11}-[0-9A-F]{12}$/.test(code))
    return empty;
  const courseId = code ? parseInt(code.split("-")[0], 36) : null;
  if (
    courseId !== null &&
    (courseId < 1 ||
      !Number.isSafeInteger(courseId) ||
      joinCode(courseId) !== code)
  )
    return empty;
  const { rows, alreadyEnrolled } = await classroomRpc<{
    rows: Listing[];
    alreadyEnrolled: boolean;
  }>(student, "courses", { course: courseId });
  return {
    courses: rows.map((row) => present(row, String(row.course_id))),
    alreadyEnrolled,
  };
}
