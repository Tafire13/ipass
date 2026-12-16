import { z } from "zod";
import { MAX_MEMORY_MB } from "../../lib/runner-limits";

const id = z.number().int().positive();
const title = z.string().trim().min(1).max(200);
const score = z.number().positive().max(999.99).multipleOf(0.01);
const dateTime = z.iso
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

const problem = z.object({
  title,
  category: z.string().max(100),
  statement: z.string().refine((s) => !!s.trim()),
  input_description: z.string(),
  output_description: z.string(),
  max_score: score,
  time_limit_sec: score,
  memory_limit_mb: id.max(MAX_MEMORY_MB),
  semantic_threshold: z.number().min(0).max(100).multipleOf(0.01),
  reference_language_id: id,
  reference_solution: z.string(),
  languages: z.array(id).min(1),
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
      score_weight: score,
    }),
  ),
});

const course = z.object({
  course_code: z.string().trim().min(1).toUpperCase().max(20),
  course_name: title.max(150),
  semester: z
    .string()
    .trim()
    .regex(/^(1|2|3|ฤดูร้อน)\/[0-9]{4}$/),
});
export type TeachingCourse = z.infer<typeof course>;

const exam = z.object({
  course_id: id.nullable(),
  title,
  description: z.string(),
  room_code: z.string().trim().max(50),
  opens_at: dateTime,
  closes_at: dateTime,
  status: z.enum(["DRAFT", "OPEN", "CLOSED"]),
  is_public: z.boolean(),
  is_approved: z.boolean(),
  allow_review: z.boolean(),
  leaderboard_enabled: z.boolean(),
  items: z.array(z.object({ problem_id: id, assigned_score: score })),
  emails: z.array(z.email().max(100).toLowerCase().endsWith("@msu.ac.th")),
});

export const mutation = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("member"),
    course_id: id,
    email: z.email().max(100).toLowerCase().endsWith("@msu.ac.th"),
    remove: z.boolean(),
  }),
  z.object({ kind: z.literal("course"), data: course }),
  z.object({ kind: z.literal("problem"), id: id.optional(), data: problem }),
  z.object({ kind: z.literal("exam"), id: id.optional(), data: exam }),
  z.object({ kind: z.literal("delete"), id }),
]);

export type Change = z.infer<typeof mutation>;
export type Problem = z.infer<typeof problem>;
export type Exam = z.infer<typeof exam>;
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
export function locked(board: Board, examId: number) {
  return board.attempts.some((row) => row.exam_id === examId);
}
export function fixedProblem(board: Board, problemId: number) {
  return board.exams.some(
    (e) =>
      (e.status !== "DRAFT" || locked(board, e.exam_id)) &&
      e.items.some((item) => item.problem_id === problemId),
  );
}

export function validate(board: Board, change: Change) {
  if (change.kind === "member") {
    if (!board.courses.some((c) => c.course_id === change.course_id))
      return "ไม่พบวิชาของคุณ";
    const found = board.members.some(
      (m) => m.course_id === change.course_id && m.email === change.email,
    );
    if (found !== change.remove) return found ? "มีนักเรียนในวิชาแล้ว" : "ไม่พบสมาชิก";
    return;
  }
  if (change.kind === "course") {
    const c = change.data;
    if (
      board.courses.some(
        (x) =>
          x.course_code.toUpperCase() === c.course_code &&
          x.semester === c.semester,
      )
    )
      return "มีรหัสวิชานี้ในภาคเรียนที่เลือกแล้ว";
    return;
  }
  if (change.kind === "exam") {
    const e = change.data;
    const previous = board.exams.find((x) => x.exam_id === change.id);
    if (change.id && !previous) return "ไม่พบรอบสอบ";
    if (!board.courses.some((c) => c.course_id === e.course_id))
      return "กรุณาเลือกวิชาของคุณก่อนบันทึกรอบสอบ";
    if (previous?.course_id && previous.course_id !== e.course_id)
      return "ไม่สามารถย้ายรอบสอบข้ามวิชาได้";
    if (e.opens_at >= e.closes_at) return "เวลาปิดต้องอยู่หลังเวลาเปิด";
    if (new Set(e.emails).size !== e.emails.length) return "มีอีเมลซ้ำ";
    if (new Set(e.items.map((x) => x.problem_id)).size !== e.items.length)
      return "มีโจทย์ซ้ำ";
    if (
      previous &&
      (previous.status !== "DRAFT" || locked(board, previous.exam_id)) &&
      JSON.stringify(
        previous.items.map((i) => [i.problem_id, i.assigned_score]),
      ) !== JSON.stringify(e.items.map((i) => [i.problem_id, i.assigned_score]))
    )
      return "แก้ชุดข้อสอบได้เฉพาะฉบับร่างที่ยังไม่มีการส่ง";
    if (previous && locked(board, previous.exam_id) && e.status === "DRAFT")
      return "มีผู้ส่งคำตอบแล้ว";
    if (
      e.status === "OPEN" &&
      (!e.items.length || (!e.is_public && !e.emails.length))
    )
      return "กรุณาเพิ่มโจทย์และกำหนดผู้มีสิทธิ์ก่อนเปิดสอบ";
    for (const item of e.items) {
      const p = board.problems.find((x) => x.problem_id === item.problem_id);
      if (!p) return "ไม่พบโจทย์ในคลังของคุณ";
      if (e.status === "OPEN" && !p.cases.length)
        return "ทุกโจทย์ต้องมีชุดทดสอบก่อนเปิดสอบ";
    }
  } else {
    if (change.id && !board.problems.some((p) => p.problem_id === change.id))
      return "ไม่พบโจทย์";
    if (change.kind === "delete") {
      if (
        board.exams.some((e) => e.items.some((i) => i.problem_id === change.id))
      )
        return "นำโจทย์ออกจากชุดข้อสอบก่อนลบ";
      return;
    }
    const p = change.data;
    if (change.id && fixedProblem(board, change.id))
      return "โจทย์นี้อยู่ในรอบที่ล็อกแล้ว";
    if (
      !p.languages.includes(p.reference_language_id) ||
      new Set(p.languages).size !== p.languages.length ||
      p.languages.some(
        (id) => !board.languages.some((l) => l.language_id === id),
      )
    )
      return "เลือกภาษาที่อนุญาตให้ตรงกับภาษาเฉลย";
    if (
      new Set(p.libraries.map((l) => l.library_name)).size !==
      p.libraries.length
    )
      return "มีชื่อ Library ซ้ำ";
  }
}
