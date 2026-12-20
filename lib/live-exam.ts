import "server-only";
import { languageName } from "./language-name";
import { MAX_MEMORY_MB } from "./runner-limits";
import { classroomRpc, type Actor } from "./classroom";
import type { Student } from "./student-courses";
import type { Attempt, Language, Problem } from "../app/dashboard/model";

export type EditorLanguageId = "python3" | "cpp17" | "java21" | "c17";

type ExamQuestion = Pick<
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

type ExamPaper = {
  title: string;
  end: number;
  questions: ExamQuestion[];
};

type ExamAnswerInput = {
  problem: number;
  language: string;
  sourceCode: string;
  review: boolean;
};

type SubmissionOutcome = Pick<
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

/**
 * แปลงรหัสภาษาจากฐานข้อมูล (เช่น java17, c11) ให้ตรงกับชื่อภาษาที่ใช้ใน Editor และ Docker runner
 */
export function syntax(language: Language): EditorLanguageId | null {
  switch (language.language_code) {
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

/**
 * คัดกรองข้อมูลข้อสอบสำหรับส่งให้ฝั่งเบราว์เซอร์ของนิสิต
 * ส่งเฉพาะชุดทดสอบแบบสาธารณะ (is_public = true) และไม่ส่งโค้ดเฉลยหรือเคสซ่อน
 */
export function publicPaper(paper: ExamPaper) {
  return {
    title: paper.title,
    end: paper.end,
    questions: paper.questions.map((question) => {
      const supportedLanguages: { id: EditorLanguageId; label: string }[] = [];

      for (const language of question.languages) {
        const editorLanguageId = syntax(language);
        if (editorLanguageId) {
          supportedLanguages.push({
            id: editorLanguageId,
            label: languageName(language.language_code),
          });
        }
      }

      const publicExamples = question.cases
        .filter((testCase) => testCase.is_public)
        .map((testCase, index) => ({
          name: `ตัวอย่าง ${index + 1}`,
          input: testCase.input_data,
          output: testCase.expected_output,
        }));

      return {
        id: question.id,
        title: question.title,
        statement: question.statement,
        input: question.input_description,
        output: question.output_description,
        points: question.points,
        time: question.time_limit_sec,
        memory: Math.min(MAX_MEMORY_MB, question.memory_limit_mb),
        policy: question.library_constraint_mode,
        libraries: question.libraries,
        last: question.last,
        languages: supportedLanguages,
        examples: publicExamples,
      };
    }),
  };
}

export type PublicPaper = ReturnType<typeof publicPaper>;

function findSelectedQuestion(paper: ExamPaper, answer?: ExamAnswerInput) {
  if (!answer) {
    return null;
  }

  const question = paper.questions.find((item) => item.id === answer.problem);
  if (!question || question.cases.length === 0) {
    return null;
  }

  const language = question.languages.find(
    (item) => syntax(item) === answer.language,
  );
  if (!language) {
    return null;
  }

  return { q: question, l: language };
}

/**
 * ตรวจสอบสิทธิ์และเวลาเปิดสอบของนิสิตก่อนโหลดข้อสอบหรือบันทึกการส่งคำตอบ
 */
export async function accessExam(
  student: Student,
  section: string,
  examId: number,
  answer?: ExamAnswerInput,
) {
  const studentId = Number(student.id);
  const courseId = Number(section);

  const isInvalidStudent =
    student.role !== "STUDENT" ||
    !student.email ||
    !Number.isSafeInteger(studentId) ||
    studentId < 1;

  const isInvalidExam = !Number.isSafeInteger(examId) || examId < 1;
  const isInvalidSection =
    !/^[1-9]\d*$/.test(section) || !Number.isSafeInteger(courseId);

  if (isInvalidStudent || isInvalidExam || isInvalidSection) {
    return null;
  }

  const result = await classroomRpc<{
    paper: ExamPaper;
    submission: number;
  } | null>(student, "exam", {
    course: courseId,
    exam: examId,
    answer,
  });

  if (!result) {
    return null;
  }

  const selected = findSelectedQuestion(result.paper, answer);
  if (answer && !selected) {
    return null;
  }

  return {
    ...result,
    now: Date.now(),
    selected,
    actor: student,
  };
}

/**
 * บันทึกผลการรัน Docker และผลประเมินจาก LLM ลงฐานข้อมูลหลังตรวจเสร็จ
 */
export async function finishExam(
  session: {
    actor: Actor;
    submission: number;
    selected: NonNullable<ReturnType<typeof findSelectedQuestion>>;
  },
  outcome: SubmissionOutcome,
) {
  const { submission, selected } = session;
  const question = selected.q;

  const resultsWithCaseId = outcome.results.map((resultItem, index) => ({
    ...resultItem,
    test_case_id: question.cases[index].test_case_id,
  }));

  await classroomRpc(session.actor, "finish", {
    submission,
    out: {
      ...outcome,
      results: resultsWithCaseId,
    },
  });
}
