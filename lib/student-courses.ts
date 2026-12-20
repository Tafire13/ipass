import "server-only";
import type { TeachingCourse } from "../app/dashboard/model";
import type { Course, CourseAccent, CourseExam } from "../app/home/course-data";
import { classroomRpc, joinCode } from "./classroom";

export type Student = {
  name?: string;
  id: string;
  email: string;
  role: string;
};

type ExamScheduleRow = {
  exam_id: number;
  title: string;
  description: string | null;
  opens_at: string;
  closes_at: string;
};

type CourseListingRow = TeachingCourse & {
  course_id: number;
  teacher: string;
  exams: ExamScheduleRow[];
};

const COURSE_ACCENTS: CourseAccent[] = ["orange", "blue", "teal"];
const JOIN_CODE_PATTERN = /^[0-9A-Z]{1,11}-[0-9A-F]{12}$/;

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  day: "numeric",
  month: "short",
  year: "numeric",
});

const thaiTimeFormatter = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  hour: "2-digit",
  minute: "2-digit",
});

function getExamStatusTag(nowMs: number, startMs: number, endMs: number): string {
  if (nowMs < startMs) {
    return "กำลังจะมาถึง";
  }
  if (nowMs >= endMs) {
    return "สิ้นสุดแล้ว";
  }
  return "เปิดสอบ";
}

function formatExamSchedule(
  examRow: ExamScheduleRow,
  courseCode: string,
): CourseExam {
  const startDate = new Date(`${examRow.opens_at}+07:00`);
  const endDate = new Date(`${examRow.closes_at}+07:00`);
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const nowMs = Date.now();

  const startDateLabel = thaiDateFormatter.format(startDate);
  const endDateLabel = thaiDateFormatter.format(endDate);
  const startTimeLabel = thaiTimeFormatter.format(startDate);
  const endTimeLabel = thaiTimeFormatter.format(endDate);

  const isSameDay = startDateLabel === endDateLabel;
  const timeRange = isSameDay
    ? `${startTimeLabel} – ${endTimeLabel}`
    : `${startTimeLabel} – ${endDateLabel} ${endTimeLabel}`;

  const durationMinutes = Math.round((endMs - startMs) / 60000);

  return {
    id: String(examRow.exam_id),
    kind: "exam",
    tag: getExamStatusTag(nowMs, startMs, endMs),
    code: courseCode,
    title: examRow.title,
    description: examRow.description ?? "",
    date: startDateLabel,
    time: timeRange,
    duration: `${durationMinutes} นาที`,
    dateValue: startMs,
  };
}

function formatCourseForStudent(
  courseRow: CourseListingRow,
  sectionId: string,
): Course {
  const [semester, academicYear] = courseRow.semester.split("/");

  const exams = courseRow.exams
    .map((examRow) => formatExamSchedule(examRow, courseRow.course_code))
    .sort((first, second) => first.dateValue - second.dateValue);

  const accentIndex = (courseRow.course_id - 1) % COURSE_ACCENTS.length;

  return {
    sectionId,
    courseCode: courseRow.course_code,
    title: courseRow.course_name,
    description: "",
    sectionCode: "",
    academicYear: academicYear ?? "",
    semester,
    teacher: courseRow.teacher,
    accent: COURSE_ACCENTS[accentIndex],
    exams,
  };
}

function parseCourseIdFromJoinCode(code: string): number | null {
  if (!JOIN_CODE_PATTERN.test(code)) {
    return null;
  }

  const [encodedId] = code.split("-");
  const courseId = parseInt(encodedId, 36);

  if (courseId < 1 || !Number.isSafeInteger(courseId)) {
    return null;
  }

  if (joinCode(courseId) !== code) {
    return null;
  }

  return courseId;
}

/**
 * ดึงรายวิชาที่นิสิตลงทะเบียนไว้ (และถ้าระบุ code จะตรวจสอบรหัสและลงทะเบียนเข้าวิชาให้ด้วย)
 */
export async function studentCourses(student: Student, code?: string) {
  const emptyResult = { courses: [] as Course[], alreadyEnrolled: false };
  const studentId = Number(student.id);

  if (
    student.role !== "STUDENT" ||
    !Number.isSafeInteger(studentId) ||
    studentId <= 0 ||
    !student.email
  ) {
    return emptyResult;
  }

  let targetCourseId: number | null = null;
  if (code !== undefined) {
    targetCourseId = parseCourseIdFromJoinCode(code);
    if (targetCourseId === null) {
      return emptyResult;
    }
  }

  const response = await classroomRpc<{
    rows: CourseListingRow[];
    alreadyEnrolled: boolean;
  }>(student, "courses", { course: targetCourseId });

  const courses = response.rows.map((courseRow) =>
    formatCourseForStudent(courseRow, String(courseRow.course_id)),
  );

  return {
    courses,
    alreadyEnrolled: response.alreadyEnrolled,
  };
}
