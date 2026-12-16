import "server-only";
import { languageName } from "./language-name";
import { MAX_MEMORY_MB } from "./runner-limits";
import { classroomRpc, type Actor } from "./classroom";
import type { Student } from "./student-courses";
import type { Attempt, Problem, Language } from "../app/dashboard/model";

type Question = Pick<
  Problem,
  | "title"
  | "statement"
  | "input_description"
  | "output_description"
  | "time_limit_sec"
  | "memory_limit_mb"
  | "semantic_threshold"
  | "library_constraint_mode"
  | "libraries"
> & {
  id: number;
  points: number;
  languages: Language[];
  cases: (Problem["cases"][number] & { test_case_id: number })[];
  last: string | null;
};
type Paper = { title: string; end: number; questions: Question[] };
type Answer = {
  problem: number;
  language: string;
  sourceCode: string;
  review: boolean;
};
type Outcome = Pick<
  Attempt,
  | "status"
  | "passed_cases"
  | "runtime_ms"
  | "final_score"
  | "logic_similarity"
  | "semantic_similarity"
  | "library_compliant"
  | "error_message"
  | "results"
>;
export function syntax(
  l: Language,
): "python3" | "cpp17" | "java21" | "c17" | null {
  switch (l.language_code) {
    case "python3":
      return "python3";
    case "cpp17":
      return "cpp17";
    case "java17":
      return "java21";
    case "c11":
      return "c17";
    default:
      return null;
  }
}
export function publicPaper(p: Paper) {
  return {
    title: p.title,
    end: p.end,
    questions: p.questions.map((q) => ({
      id: q.id,
      title: q.title,
      statement: q.statement,
      input: q.input_description,
      output: q.output_description,
      points: q.points,
      time: q.time_limit_sec,
      memory: Math.min(MAX_MEMORY_MB, q.memory_limit_mb),
      policy: q.library_constraint_mode,
      libraries: q.libraries,
      last: q.last,
      languages: q.languages.flatMap((l) => {
        const id = syntax(l);
        return id
          ? [
              {
                id,
                label: languageName(l.language_code),
              },
            ]
          : [];
      }),
      examples: q.cases
        .filter((c) => c.is_public)
        .map((c, i) => ({
          name: "ตัวอย่าง " + (i + 1),
          input: c.input_data,
          output: c.expected_output,
        })),
    })),
  };
}
export type PublicPaper = ReturnType<typeof publicPaper>;
function selection(p: Paper, a?: Answer) {
  const q = p.questions.find((x) => x.id === a?.problem);
  const l = q?.languages.find((x) => syntax(x) === a?.language);
  return q && l && q.cases.length ? { q, l } : null;
}
export async function accessExam(
  student: Student,
  section: string,
  exam: number,
  a?: Answer,
) {
  if (
    student.role !== "STUDENT" ||
    !student.email ||
    !Number.isSafeInteger(+student.id) ||
    +student.id < 1 ||
    !Number.isSafeInteger(exam) ||
    exam < 1
  )
    return null;
  if (!/^[1-9]\d*$/.test(section) || !Number.isSafeInteger(+section))
    return null;
  const result = await classroomRpc<{
    paper: Paper;
    submission: number;
  } | null>(student, "exam", { course: +section, exam, answer: a });
  if (!result) return null;
  const selected = selection(result.paper, a);
  if (a && !selected) return null;
  return { ...result, now: Date.now(), selected, actor: student };
}
export async function finishExam(
  session: {
    actor: Actor;
    submission: number;

    selected: NonNullable<ReturnType<typeof selection>>;
  },
  out: Outcome,
) {
  const {
    submission,

    selected: { q },
  } = session;
  await classroomRpc(session.actor, "finish", {
    submission,
    out: {
      ...out,
      results: out.results.map((r, i) => ({
        ...r,
        test_case_id: q.cases[i].test_case_id,
      })),
    },
  });
}
