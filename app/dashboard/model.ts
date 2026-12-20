import { z } from "zod";
import { MAX_MEMORY_MB } from "../../lib/runner-limits";

const positiveIdSchema = z.number().int().positive();
const titleSchema = z.string().trim().min(1).max(200);
const scoreSchema = z.number().positive().max(999.99).multipleOf(0.01);
const localDateTimeSchema = z.iso
  .datetime({ local: true, precision: -1 })
  .refine((value) => value.length === 16);

export const statuses = {
  DRAFT: "ฉบับร่าง",
  OPEN: "เปิดสอบ",
  CLOSED: "ปิดสอบ",
};

export const policies = {
  UNRESTRICTED: "ไม่จำกัด",
  NO_LIBRARY: "ห้ามใช้ Library",
  STANDARD_ONLY: "เฉพาะมาตรฐาน",
};

const problemSchema = z.object({
  title: titleSchema,
  category: z.string().max(100),
  statement: z.string().refine((text) => text.trim().length > 0),
  input_description: z.string(),
  output_description: z.string(),
  max_score: scoreSchema,
  time_limit_sec: scoreSchema,
  memory_limit_mb: positiveIdSchema.max(MAX_MEMORY_MB),
  semantic_threshold: z.number().min(0).max(100).multipleOf(0.01),
  reference_language_id: positiveIdSchema,
  reference_solution: z.string(),
  languages: z.array(positiveIdSchema).min(1),
  library_constraint_mode: z.enum([
    "UNRESTRICTED",
    "NO_LIBRARY",
    "STANDARD_ONLY",
  ]),
  libraries: z.array(
    z.object({
      library_name: z.string().trim().min(1).max(100),
      rule_type: z.enum(["ALLOWED", "FORBIDDEN"]),
    }),
  ),
  cases: z.array(
    z.object({
      input_data: z.string(),
      expected_output: z.string(),
      is_public: z.boolean(),
      score_weight: scoreSchema,
    }),
  ),
});

const courseSchema = z.object({
  course_code: z.string().trim().min(1).toUpperCase().max(20),
  course_name: titleSchema.max(150),
  semester: z
    .string()
    .trim()
    .regex(/^(1|2|3|ฤดูร้อน)\/[0-9]{4}$/),
});

const examSchema = z.object({
  course_id: positiveIdSchema.nullable(),
  title: titleSchema,
  description: z.string(),
  room_code: z.string().trim().max(50),
  opens_at: localDateTimeSchema,
  closes_at: localDateTimeSchema,
  status: z.enum(["DRAFT", "OPEN", "CLOSED"]),
  is_public: z.boolean(),
  is_approved: z.boolean(),
  allow_review: z.boolean(),
  leaderboard_enabled: z.boolean(),
  items: z.array(
    z.object({
      problem_id: positiveIdSchema,
      assigned_score: scoreSchema,
    }),
  ),
  emails: z.array(z.email().max(100).toLowerCase().endsWith("@msu.ac.th")),
});

export const mutation = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("member"),
    course_id: positiveIdSchema,
    email: z.email().max(100).toLowerCase().endsWith("@msu.ac.th"),
    remove: z.boolean(),
  }),
  z.object({ kind: z.literal("course"), data: courseSchema }),
  z.object({
    kind: z.literal("problem"),
    id: positiveIdSchema.optional(),
    data: problemSchema,
  }),
  z.object({
    kind: z.literal("exam"),
    id: positiveIdSchema.optional(),
    data: examSchema,
  }),
  z.object({ kind: z.literal("delete"), id: positiveIdSchema }),
]);

export type TeachingCourse = z.infer<typeof courseSchema>;
export type Change = z.infer<typeof mutation>;
export type Problem = z.infer<typeof problemSchema>;
export type Exam = z.infer<typeof examSchema>;

export type Language = {
  language_code: string;
  language_id: number;
  display_name: string;
  version: string | null;
};

export type Attempt = {
  submission_id: number;
  exam_id: number;
  problem_id: number;
  fullname: string;
  email: string;
  student_no: string | null;
  display_name: string;
  attempt_no: number;
  submitted_at: string;
  status: string;
  source_code: string;
  passed_cases: number;
  total_cases: number;
  runtime_ms: number | null;
  memory_kb: number | null;
  error_message: string | null;
  final_score: number | null;
  logic_similarity: number | null;
  semantic_similarity: number | null;
  ai_feedback: string | null;
  code_quality_score: number | null;
  library_compliant: boolean | null;
  results: {
    order_no: number;
    is_passed: boolean;
    actual_output: string | null;
    runtime_ms: number | null;
  }[];
};

export type Member = {
  course_id: number;
  email: string;
  fullname: string;
  student_no: string | null;
};

export type Board = {
  members: Member[];
  courses: (TeachingCourse & { course_id: number })[];
  languages: Language[];
  problems: (Problem & { problem_id: number; problem_code: string })[];
  exams: (Exam & { exam_id: number })[];
  attempts: Attempt[];
};

export type Snapshot = Board & {
  revision: string;
  joinCodes: Record<number, string>;
};

/** ตรวจว่ารอบสอบนี้มีนิสิตส่งคำตอบแล้วหรือไม่ */
export function locked(board: Board, examId: number): boolean {
  return board.attempts.some((attempt) => attempt.exam_id === examId);
}

/** ตรวจว่าโจทย์นี้ถูกนำไปใช้ในรอบสอบที่เปิดใช้งานหรือมีผู้ส่งแล้วหรือไม่ */
export function fixedProblem(board: Board, problemId: number): boolean {
  return board.exams.some((exam) => {
    const isExamLocked = exam.status !== "DRAFT" || locked(board, exam.exam_id);
    const containsProblem = exam.items.some(
      (item) => item.problem_id === problemId,
    );
    return isExamLocked && containsProblem;
  });
}

function validateMemberChange(
  board: Board,
  change: Extract<Change, { kind: "member" }>,
): string | undefined {
  const courseExists = board.courses.some(
    (course) => course.course_id === change.course_id,
  );
  if (!courseExists) {
    return "ไม่พบวิชาของคุณ";
  }

  const isAlreadyMember = board.members.some(
    (member) =>
      member.course_id === change.course_id && member.email === change.email,
  );

  if (isAlreadyMember !== change.remove) {
    return isAlreadyMember ? "มีนักเรียนในวิชาแล้ว" : "ไม่พบสมาชิก";
  }

  return undefined;
}

function validateCourseChange(
  board: Board,
  change: Extract<Change, { kind: "course" }>,
): string | undefined {
  const newCourse = change.data;
  const isDuplicateCourse = board.courses.some(
    (existing) =>
      existing.course_code.toUpperCase() === newCourse.course_code &&
      existing.semester === newCourse.semester,
  );

  if (isDuplicateCourse) {
    return "มีรหัสวิชานี้ในภาคเรียนที่เลือกแล้ว";
  }

  return undefined;
}

function validateExamChange(
  board: Board,
  change: Extract<Change, { kind: "exam" }>,
): string | undefined {
  const examData = change.data;
  const previousExam = board.exams.find(
    (existing) => existing.exam_id === change.id,
  );

  if (change.id && !previousExam) {
    return "ไม่พบรอบสอบ";
  }

  const hasValidCourse = board.courses.some(
    (course) => course.course_id === examData.course_id,
  );
  if (!hasValidCourse) {
    return "กรุณาเลือกวิชาของคุณก่อนบันทึกรอบสอบ";
  }

  if (previousExam?.course_id && previousExam.course_id !== examData.course_id) {
    return "ไม่สามารถย้ายรอบสอบข้ามวิชาได้";
  }

  if (examData.opens_at >= examData.closes_at) {
    return "เวลาปิดต้องอยู่หลังเวลาเปิด";
  }

  if (new Set(examData.emails).size !== examData.emails.length) {
    return "มีอีเมลซ้ำ";
  }

  const uniqueProblemIds = new Set(
    examData.items.map((item) => item.problem_id),
  );
  if (uniqueProblemIds.size !== examData.items.length) {
    return "มีโจทย์ซ้ำ";
  }

  if (previousExam) {
    const isExamLocked =
      previousExam.status !== "DRAFT" || locked(board, previousExam.exam_id);
    const previousItems = JSON.stringify(
      previousExam.items.map((item) => [item.problem_id, item.assigned_score]),
    );
    const nextItems = JSON.stringify(
      examData.items.map((item) => [item.problem_id, item.assigned_score]),
    );

    if (isExamLocked && previousItems !== nextItems) {
      return "แก้ชุดข้อสอบได้เฉพาะฉบับร่างที่ยังไม่มีการส่ง";
    }

    if (locked(board, previousExam.exam_id) && examData.status === "DRAFT") {
      return "มีผู้ส่งคำตอบแล้ว";
    }
  }

  if (examData.status === "OPEN") {
    const missingItems = examData.items.length === 0;
    const missingWhitelist = !examData.is_public && examData.emails.length === 0;
    if (missingItems || missingWhitelist) {
      return "กรุณาเพิ่มโจทย์และกำหนดผู้มีสิทธิ์ก่อนเปิดสอบ";
    }
  }

  for (const item of examData.items) {
    const problem = board.problems.find(
      (candidate) => candidate.problem_id === item.problem_id,
    );
    if (!problem) {
      return "ไม่พบโจทย์ในคลังของคุณ";
    }
    if (examData.status === "OPEN" && problem.cases.length === 0) {
      return "ทุกโจทย์ต้องมีชุดทดสอบก่อนเปิดสอบ";
    }
  }

  return undefined;
}

function validateProblemChange(
  board: Board,
  change: Extract<Change, { kind: "problem" | "delete" }>,
): string | undefined {
  if (
    change.id &&
    !board.problems.some((problem) => problem.problem_id === change.id)
  ) {
    return "ไม่พบโจทย์";
  }

  if (change.kind === "delete") {
    const isUsedInExam = board.exams.some((exam) =>
      exam.items.some((item) => item.problem_id === change.id),
    );
    if (isUsedInExam) {
      return "นำโจทย์ออกจากชุดข้อสอบก่อนลบ";
    }
    return undefined;
  }

  if (change.id && fixedProblem(board, change.id)) {
    return "โจทย์นี้อยู่ในรอบที่ล็อกแล้ว";
  }

  const problemData = change.data;
  const hasReferenceLanguage = problemData.languages.includes(
    problemData.reference_language_id,
  );
  const hasDuplicateLanguages =
    new Set(problemData.languages).size !== problemData.languages.length;
  const hasUnknownLanguage = problemData.languages.some(
    (languageId) =>
      !board.languages.some((language) => language.language_id === languageId),
  );

  if (!hasReferenceLanguage || hasDuplicateLanguages || hasUnknownLanguage) {
    return "เลือกภาษาที่อนุญาตให้ตรงกับภาษาเฉลย";
  }

  const uniqueLibraryNames = new Set(
    problemData.libraries.map((library) => library.library_name),
  );
  if (uniqueLibraryNames.size !== problemData.libraries.length) {
    return "มีชื่อ Library ซ้ำ";
  }

  return undefined;
}

/** ตรวจสอบความถูกต้องของข้อมูลก่อนส่งไปบันทึกใน Supabase */
export function validate(board: Board, change: Change): string | undefined {
  switch (change.kind) {
    case "member":
      return validateMemberChange(board, change);
    case "course":
      return validateCourseChange(board, change);
    case "exam":
      return validateExamChange(board, change);
    case "problem":
    case "delete":
      return validateProblemChange(board, change);
  }
}
