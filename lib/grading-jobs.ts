import "server-only";
import { llmReviewQueue, submissionDockerQueue } from "./concurrency-queue";
import {
  runBatchInContainer,
  type RunnerLanguageId,
  type RunResult,
} from "./docker-runner";
import { accessExam, finishExam } from "./live-exam";
import { reviewCode } from "../app/api/exam/run/review";

export type GradingJobState =
  | "queued"
  | "running"
  | "grading"
  | "done"
  | "pending";

export type SubmissionVerdict = "AC" | "WA" | "RE" | "CE" | "TLE" | "PENDING";

export type GradingJob = {
  submissionId: number;
  studentId: string;
  studentEmail: string;
  questionId: number;
  examId: number;
  state: GradingJobState;
  queuePosition: number;
  percent?: number;
  locked?: boolean;
  score?: number;
  status?: SubmissionVerdict;
  errorMessage?: string;
  updatedAt: number;
};

type ExamSession = NonNullable<Awaited<ReturnType<typeof accessExam>>>;
type SelectedExamSession = ExamSession & {
  selected: NonNullable<ExamSession["selected"]>;
};

type GlobalJobStore = {
  __ipassGradingJobs?: Map<number, GradingJob>;
  __ipassQueuedSubmissionIds?: number[];
};

const JOB_RETENTION_MS = 15 * 60 * 1000;
const globalStore = globalThis as unknown as GlobalJobStore;

const jobMap =
  globalStore.__ipassGradingJobs ??
  (globalStore.__ipassGradingJobs = new Map<number, GradingJob>());

const queuedSubmissionIds =
  globalStore.__ipassQueuedSubmissionIds ??
  (globalStore.__ipassQueuedSubmissionIds = []);

function pruneExpiredJobs() {
  const cutoff = Date.now() - JOB_RETENTION_MS;
  for (const [submissionId, job] of jobMap.entries()) {
    const isFinished = job.state === "done" || job.state === "pending";
    if (isFinished && job.updatedAt < cutoff) {
      jobMap.delete(submissionId);
    }
  }
}

function removeFromQueueTracker(submissionId: number) {
  const index = queuedSubmissionIds.indexOf(submissionId);
  if (index >= 0) {
    queuedSubmissionIds.splice(index, 1);
  }
}

function updateJob(submissionId: number, fields: Partial<GradingJob>) {
  const existing = jobMap.get(submissionId);
  if (!existing) {
    return;
  }

  jobMap.set(submissionId, {
    ...existing,
    ...fields,
    updatedAt: Date.now(),
  });
}

function determineSubmissionStatus(
  results: RunResult[],
  isPassed: boolean,
): "TLE" | "RE" | "AC" | "WA" {
  if (results.some((item) => item.status === "timeout")) {
    return "TLE";
  }
  if (results.some((item) => item.status !== "success")) {
    return "RE";
  }
  return isPassed ? "AC" : "WA";
}

async function processGradingJob(params: {
  session: SelectedExamSession;
  language: RunnerLanguageId;
  sourceCode: string;
}) {
  const { session, language, sourceCode } = params;
  const submissionId = session.submission;
  const question = session.selected.q;
  const selectedLanguage = session.selected.l;

  try {
    // ขั้นตอนที่ 1: เข้าคิว Docker เพื่อคอมไพล์ 1 ครั้งและรันครบทุก Test Case ใน 1 Container
    const batchResult = await submissionDockerQueue.enqueue(async () => {
      removeFromQueueTracker(submissionId);
      updateJob(submissionId, { state: "running", queuePosition: 0 });

      return runBatchInContainer({
        languageId: language,
        sourceCode,
        inputs: question.cases.map((testCase) => testCase.input_data),
        timeLimitSec: question.time_limit_sec,
        memoryLimitMb: question.memory_limit_mb,
      });
    });

    if (batchResult.runnerError) {
      updateJob(submissionId, {
        state: "pending",
        status: "PENDING",
        errorMessage: batchResult.runnerError,
      });
      return;
    }

    // กรณีคอมไพล์ไม่ผ่าน (CE): บันทึกผลทันทีโดยไม่ต้องส่งเข้าคิว LLM
    if (batchResult.compileError) {
      const durationMs = batchResult.results[0]?.durationMs ?? 0;

      await finishExam(session, {
        status: "CE",
        passed_cases: 0,
        runtime_ms: durationMs,
        error_message: batchResult.compileError,
        logic_similarity: 0,
        semantic_similarity: 0,
        library_compliant: true,
        final_score: 0,
        results: question.cases.map((_, index) => ({
          order_no: index + 1,
          is_passed: false,
          actual_output: "",
          runtime_ms: durationMs,
        })),
      });

      updateJob(submissionId, {
        state: "done",
        status: "CE",
        percent: 0,
        locked: false,
        score: 0,
        errorMessage: batchResult.compileError,
      });
      return;
    }

    const runResults = batchResult.results;
    const evaluatedCases = question.cases.map((testCase, index) => {
      const runResult = runResults[index];
      const isExactMatch =
        runResult.status === "success" &&
        runResult.stdout === testCase.expected_output;

      return {
        input: testCase.input_data,
        expected: testCase.expected_output,
        actual: runResult.stdout,
        status: runResult.status,
        exact: isExactMatch,
      };
    });

    // ขั้นตอนที่ 2: เข้าคิว LLM (เช่น Jupyter Notebook server) เพื่อประเมินตรรกะและกฎ Library
    updateJob(submissionId, { state: "grading", queuePosition: 0 });

    const reviewResult = await llmReviewQueue.enqueue(() =>
      reviewCode({
        language: selectedLanguage.language_code ?? language,
        sourceCode,
        cases: evaluatedCases,
        task: {
          statement: question.statement,
          input: question.input_description,
          output: question.output_description,
          policy: question.library_constraint_mode,
          libraries: question.libraries,
        },
      }),
    );

    const hasValidScore =
      "percent" in reviewResult && typeof reviewResult.percent === "number";

    const requiredPercent = Math.max(95, question.semantic_threshold);
    const allCasesSucceeded = evaluatedCases.every(
      (item) => item.status === "success",
    );
    const isPassed =
      hasValidScore &&
      reviewResult.compliant &&
      reviewResult.percent >= requiredPercent &&
      allCasesSucceeded;

    const finalStatus = determineSubmissionStatus(runResults, isPassed);
    const passedCaseCount = evaluatedCases.filter((item) => item.exact).length;
    const maxRuntimeMs = Math.max(...runResults.map((item) => item.durationMs));
    const awardedScore = isPassed ? question.points : 0;

    // ขั้นตอนที่ 3: บันทึกผลตรวจลงฐานข้อมูล Supabase
    await finishExam(session, {
      status: hasValidScore ? finalStatus : "PENDING",
      passed_cases: passedCaseCount,
      runtime_ms: maxRuntimeMs,
      error_message: hasValidScore ? null : "รอผลประเมินจาก LLM",
      logic_similarity: hasValidScore ? reviewResult.logic : null,
      semantic_similarity: hasValidScore ? reviewResult.output : null,
      library_compliant: hasValidScore ? reviewResult.compliant : null,
      final_score: hasValidScore ? awardedScore : null,
      results: evaluatedCases.map((item, index) => ({
        order_no: index + 1,
        is_passed: item.exact,
        actual_output: item.actual.replaceAll("\0", "\uFFFD"),
        runtime_ms: runResults[index].durationMs,
      })),
    });

    if (!hasValidScore) {
      updateJob(submissionId, {
        state: "pending",
        status: "PENDING",
      });
      return;
    }

    updateJob(submissionId, {
      state: "done",
      status: finalStatus,
      percent: reviewResult.percent,
      locked: isPassed,
      score: awardedScore,
    });
  } catch {
    removeFromQueueTracker(submissionId);
    updateJob(submissionId, {
      state: "pending",
      status: "PENDING",
    });
  }
}

/**
 * นำการส่งคำตอบเข้าคิวตรวจเบื้องหลังแล้วตอบกลับทันทีโดยไม่บล็อก HTTP request
 */
export function enqueueGradingJob(params: {
  session: SelectedExamSession;
  examId: number;
  language: RunnerLanguageId;
  sourceCode: string;
}): GradingJob {
  pruneExpiredJobs();

  const { session, examId, language, sourceCode } = params;
  const submissionId = session.submission;

  queuedSubmissionIds.push(submissionId);
  const queuePosition = queuedSubmissionIds.length;

  const initialJob: GradingJob = {
    submissionId,
    studentId: session.actor.id,
    studentEmail: session.actor.email,
    questionId: session.selected.q.id,
    examId,
    state: "queued",
    queuePosition,
    updatedAt: Date.now(),
  };

  jobMap.set(submissionId, initialJob);

  // รันงานตรวจในพื้นหลัง (ไม่ await ใน HTTP request)
  void processGradingJob({ session, language, sourceCode });

  return initialJob;
}

/**
 * อ่านสถานะงานตรวจเฉพาะของนิสิตเจ้าของ submission นั้นเท่านั้น
 */
export function getGradingJobForStudent(
  submissionId: number,
  studentId: string,
  studentEmail: string,
): GradingJob | null {
  const job = jobMap.get(submissionId);
  if (!job) {
    return null;
  }

  const isOwner =
    job.studentId === studentId &&
    job.studentEmail.toLowerCase() === studentEmail.toLowerCase();

  if (!isOwner) {
    return null;
  }

  if (job.state === "queued") {
    const index = queuedSubmissionIds.indexOf(submissionId);
    return {
      ...job,
      queuePosition: index >= 0 ? index + 1 : 1,
    };
  }

  return job;
}
