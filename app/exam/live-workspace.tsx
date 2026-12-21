"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import type { PublicPaper } from "../../lib/live-exam";
import ExamWorkspace from "./workspace";

export type LanguageId = "python3" | "c17" | "cpp17" | "java21";
export type RunMode = "run" | "review";

export type RunResult = {
  status:
    | "success"
    | "compile_error"
    | "execution_error"
    | "timeout"
    | "output_limit"
    | "runner_error";
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

export type QuestionRunState = {
  selectedLanguage: LanguageId;
  activeExampleIndex: number;
  activeMode: RunMode | null;
  showRunPanel: boolean;
  runResult: RunResult | null;
  noticeMessage: string;
  percent: number | null;
  submittedCode: string;
  submittedLanguage: LanguageId | null;
};

export type QuestionSummary = {
  id: number;
  index: number;
  title: string;
  last: string | null;
  activeMode: RunMode | null;
};

export type RunQuestionParams = {
  questionId: number;
  points: number;
  mode: RunMode;
  language: LanguageId;
  sourceCode: string;
  exampleIndex: number;
};

export type Live = {
  question: PublicPaper["questions"][number];
  questionState: QuestionRunState;
  questionSummaries: QuestionSummary[];
  runningCount: number;
  title: string;
  section: string;
  exam: number;
  remainingSeconds: number;
  index: number;
  count: number;
  select: (questionIndex: number) => void;
  drafts: Map<string, string>;
  onSaveDraft: (questionId: number, code: string) => void;
  onUpdateState: (
    questionId: number,
    fields: Partial<QuestionRunState>,
  ) => void;
  onRunOrSubmit: (params: RunQuestionParams) => Promise<void>;
};

type LiveWorkspaceProps = {
  studentId: string;
  paper: PublicPaper;
  section: string;
  exam: number;
  now: number;
};

const POLL_INTERVAL_MS = 1800;
const MAX_POLL_ATTEMPTS = 120;

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ข้ามหากเบราว์เซอร์ปิด localStorage หรือพื้นที่เต็ม
  }
}

function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ข้ามหากเบราว์เซอร์ปิด localStorage
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatQueueProgressMessage(
  state: string,
  queuePosition?: number,
): string {
  if (state === "queued") {
    return queuePosition && queuePosition > 1
      ? `เข้าคิวรอตรวจ (ลำดับที่ ${queuePosition})… สลับไปทำข้ออื่นรอได้เลย`
      : "เข้าคิวรอตรวจ… สลับไปทำข้ออื่นรอได้เลย";
  }
  if (state === "running") {
    return "กำลังรันชุดทดสอบใน Docker… สลับไปทำข้ออื่นรอได้เลย";
  }
  if (state === "grading") {
    return "กำลังประเมินโค้ดด้วย AI… สลับไปทำข้ออื่นรอได้เลย";
  }
  return "กำลังตรวจคำตอบ…";
}

function createInitialQuestionState(
  question: PublicPaper["questions"][number],
): QuestionRunState {
  return {
    selectedLanguage: question.languages[0]?.id ?? "python3",
    activeExampleIndex: 0,
    activeMode: null,
    showRunPanel: true,
    runResult: null,
    noticeMessage: "",
    percent: null,
    submittedCode: "",
    submittedLanguage: null,
  };
}

const emptySubscribe = () => () => undefined;

function loadSavedIndex(storagePrefix: string, questionCount: number): number {
  const raw = readStorage(`${storagePrefix}:index`);
  if (raw === null) {
    return 0;
  }
  const parsed = Number(raw);
  if (Number.isInteger(parsed) && parsed >= 0 && parsed < questionCount) {
    return parsed;
  }
  return 0;
}

function loadSavedDrafts(
  storagePrefix: string,
  questions: PublicPaper["questions"],
): Map<string, string> {
  const draftMap = new Map<string, string>();
  for (const question of questions) {
    const savedCode = readStorage(`${storagePrefix}:draft:${question.id}`);
    if (savedCode !== null && savedCode !== "") {
      draftMap.set(String(question.id), savedCode);
    }
  }
  return draftMap;
}

function buildInitialStateMap(
  storagePrefix: string,
  questions: PublicPaper["questions"],
): Record<number, QuestionRunState> {
  const stateMap: Record<number, QuestionRunState> = {};
  for (const question of questions) {
    const initialState = createInitialQuestionState(question);
    const savedLang = readStorage(`${storagePrefix}:lang:${question.id}`);
    if (savedLang && question.languages.some((item) => item.id === savedLang)) {
      initialState.selectedLanguage = savedLang as LanguageId;
    }
    stateMap[question.id] = initialState;
  }
  return stateMap;
}

export default function LiveWorkspace(props: LiveWorkspaceProps) {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  if (!isClient) {
    return (
      <main style={{ padding: 40 }} role="status">
        กำลังโหลดพื้นที่ทำข้อสอบ…
      </main>
    );
  }

  return <LiveWorkspaceContent {...props} />;
}

function LiveWorkspaceContent({
  studentId,
  paper,
  section,
  exam,
  now,
}: LiveWorkspaceProps) {
  const storagePrefix = `ipass:exam:${studentId}:${section}:${exam}`;

  // อ่านร่างโค้ด ภาษาที่เลือก และข้อล่าสุดจาก localStorage (แยกตาม studentId) ตั้งแต่ mount แรก
  const [currentIndex, setCurrentIndex] = useState(() =>
    loadSavedIndex(storagePrefix, paper.questions.length),
  );
  const [drafts] = useState(() =>
    loadSavedDrafts(storagePrefix, paper.questions),
  );
  const [questions, setQuestions] = useState(paper.questions);
  const [stateByQuestion, setStateByQuestion] = useState<
    Record<number, QuestionRunState>
  >(() => buildInitialStateMap(storagePrefix, paper.questions));
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.ceil((paper.end - now) / 1000)),
  );

  // ใช้ Set ใน ref เพื่อป้องกันการกดส่งซ้ำในข้อเดียวกันแบบทันที แต่ยังส่งข้ออื่นพร้อมกันได้
  const runningQuestionIdsRef = useRef<Set<number>>(new Set());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleSaveDraft = useCallback(
    (questionId: number, code: string) => {
      drafts.set(String(questionId), code);
      const key = `${storagePrefix}:draft:${questionId}`;
      if (code === "") {
        removeStorage(key);
      } else {
        writeStorage(key, code);
      }
    },
    [drafts, storagePrefix],
  );

  const handleSelectQuestion = useCallback(
    (questionIndex: number) => {
      setCurrentIndex(questionIndex);
      writeStorage(`${storagePrefix}:index`, String(questionIndex));
    },
    [storagePrefix],
  );

  // นับถอยหลังเวลาสอบร่วมกันทั้งชุดข้อสอบ ไม่รีเซ็ตเวลาตอนสลับข้อ
  const examEndTime = paper.end;
  useEffect(() => {
    const timer = window.setInterval(() => {
      const secondsLeft = Math.max(
        0,
        Math.ceil((examEndTime - Date.now()) / 1000),
      );
      setRemainingSeconds(secondsLeft);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [examEndTime]);

  const updateQuestionState = useCallback(
    (questionId: number, fields: Partial<QuestionRunState>) => {
      if (!isMountedRef.current) {
        return;
      }

      if (fields.selectedLanguage) {
        writeStorage(
          `${storagePrefix}:lang:${questionId}`,
          fields.selectedLanguage,
        );
      }

      setStateByQuestion((previousMap) => {
        const current = previousMap[questionId];
        if (!current) {
          return previousMap;
        }
        return {
          ...previousMap,
          [questionId]: { ...current, ...fields },
        };
      });
    },
    [storagePrefix],
  );

  const markQuestionStatus = useCallback(
    (questionId: number, lastStatus: string) => {
      if (!isMountedRef.current) {
        return;
      }

      setQuestions((previousQuestions) =>
        previousQuestions.map((item) =>
          item.id === questionId ? { ...item, last: lastStatus } : item,
        ),
      );
    },
    [],
  );

  const applyFinalGrade = useCallback(
    (params: {
      questionId: number;
      points: number;
      language: LanguageId;
      sourceCode: string;
      grade: {
        percent?: number;
        locked?: boolean;
        score?: number;
        status?: string;
        errorMessage?: string;
        pending?: boolean;
      } | null;
    }) => {
      const { questionId, points, language, sourceCode, grade } = params;

      if (grade?.status === "CE") {
        markQuestionStatus(questionId, "CE");
        updateQuestionState(questionId, {
          submittedCode: sourceCode,
          submittedLanguage: language,
          percent: 0,
          noticeMessage: `คอมไพล์ไม่ผ่าน · 0 / ${points} คะแนน`,
          runResult: grade.errorMessage
            ? {
                status: "compile_error",
                stdout: "",
                stderr: grade.errorMessage,
                exitCode: 1,
                durationMs: 0,
                error: "คอมไพล์โปรแกรมไม่ผ่าน",
              }
            : null,
        });
        return;
      }

      if (
        typeof grade?.percent === "number" &&
        typeof grade?.locked === "boolean"
      ) {
        const verdict = grade.status ?? (grade.locked ? "AC" : "WA");
        markQuestionStatus(questionId, verdict);
        updateQuestionState(questionId, {
          submittedCode: sourceCode,
          submittedLanguage: language,
          percent: grade.percent,
          noticeMessage: `ส่งแล้ว · ${grade.score} / ${points} คะแนน`,
        });
        return;
      }

      if (grade?.pending) {
        markQuestionStatus(questionId, "PENDING");
        updateQuestionState(questionId, {
          noticeMessage: "บันทึกคำตอบแล้ว ระบบตรวจยังไม่พร้อม กรุณาแจ้งอาจารย์",
        });
        return;
      }

      updateQuestionState(questionId, {
        noticeMessage: "ตรวจคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง",
      });
    },
    [markQuestionStatus, updateQuestionState],
  );

  /**
   * ตรวจสถานะการตรวจคำตอบจากคิวเบื้องหลังทุก 1.8 วินาทีจนกว่าจะเสร็จ
   */
  const pollSubmissionStatus = useCallback(
    async (params: {
      submissionId: number;
      questionId: number;
      points: number;
      language: LanguageId;
      sourceCode: string;
    }) => {
      const { submissionId, questionId, points, language, sourceCode } = params;

      let consecutiveNetworkErrors = 0;

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
        if (!isMountedRef.current) {
          return;
        }

        await sleep(POLL_INTERVAL_MS);
        if (!isMountedRef.current) {
          return;
        }

        let statusResponse: Response;
        try {
          statusResponse = await fetch(
            `/api/exam/status?submissionId=${submissionId}`,
            { cache: "no-store" },
          );
          consecutiveNetworkErrors = 0;
        } catch {
          consecutiveNetworkErrors += 1;
          if (consecutiveNetworkErrors >= 3) {
            throw new Error("network_unreachable");
          }
          continue;
        }

        if (statusResponse.status === 401) {
          updateQuestionState(questionId, {
            noticeMessage:
              "เซสชันหมดอายุ กรุณาคัดลอกโค้ดไว้แล้วเข้าสู่ระบบอีกครั้ง",
          });
          return;
        }

        if (!statusResponse.ok) {
          markQuestionStatus(questionId, "PENDING");
          updateQuestionState(questionId, {
            noticeMessage:
              "บันทึกคำตอบแล้ว แต่ไม่สามารถดึงผลตรวจได้ กรุณาแจ้งอาจารย์",
          });
          return;
        }

        const statusData = await statusResponse.json().catch(() => null);

        if (statusData?.state === "done" || statusData?.state === "pending") {
          applyFinalGrade({
            questionId,
            points,
            language,
            sourceCode,
            grade: statusData,
          });
          return;
        }

        if (typeof statusData?.state === "string") {
          updateQuestionState(questionId, {
            noticeMessage: formatQueueProgressMessage(
              statusData.state,
              statusData.queuePosition,
            ),
          });
        }
      }

      markQuestionStatus(questionId, "PENDING");
      updateQuestionState(questionId, {
        noticeMessage: "ระบบยังตรวจอยู่ในคิว กรุณารอสักครู่หรือแจ้งอาจารย์",
      });
    },
    [applyFinalGrade, markQuestionStatus, updateQuestionState],
  );

  /**
   * ส่งคำขอรันตัวอย่างหรือส่งตรวจคำตอบแยกตาม questionId
   * นิสิตสามารถสลับไปทำหรือส่งข้ออื่นได้ทันทีโดยผลตรวจจะอัปเดตกลับตรงข้อที่ส่งเสมอ
   */
  const handleRunOrSubmit = useCallback(
    async ({
      questionId,
      points,
      mode,
      language,
      sourceCode,
      exampleIndex,
    }: RunQuestionParams) => {
      if (runningQuestionIdsRef.current.has(questionId)) {
        return;
      }
      if (Date.now() >= examEndTime) {
        return;
      }

      runningQuestionIdsRef.current.add(questionId);
      updateQuestionState(questionId, {
        showRunPanel: mode === "run",
        percent: null,
        activeMode: mode,
        noticeMessage:
          mode === "review" ? "กำลังส่งคำตอบเข้าคิวตรวจ…" : "",
        runResult: null,
      });

      try {
        const response = await fetch("/api/exam/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            section,
            exam,
            problem: questionId,
            language,
            sourceCode,
            exampleIndex,
            review: mode === "review",
          }),
        });

        if (response.status === 401) {
          updateQuestionState(questionId, {
            noticeMessage:
              "เซสชันหมดอายุ กรุณาคัดลอกโค้ดไว้แล้วเข้าสู่ระบบอีกครั้ง",
          });
          return;
        }

        if (!response.ok) {
          updateQuestionState(questionId, {
            noticeMessage:
              response.status === 403
                ? "หมดเวลาสอบหรือไม่มีสิทธิ์เข้ารอบนี้"
                : "ดำเนินการไม่สำเร็จ ตรวจโค้ดแล้วลองอีกครั้ง",
          });
          return;
        }

        if (mode === "review") {
          const payload = await response.json().catch(() => null);

          if (
            payload?.queued &&
            typeof payload.submissionId === "number"
          ) {
            updateQuestionState(questionId, {
              noticeMessage: formatQueueProgressMessage(
                payload.state ?? "queued",
                payload.queuePosition,
              ),
            });

            await pollSubmissionStatus({
              submissionId: payload.submissionId,
              questionId,
              points,
              language,
              sourceCode,
            });
            return;
          }

          applyFinalGrade({
            questionId,
            points,
            language,
            sourceCode,
            grade: payload,
          });
          return;
        }

        const data = (await response
          .json()
          .catch(() => null)) as RunResult | null;

        if (!data || typeof data.status !== "string") {
          updateQuestionState(questionId, {
            noticeMessage: "รับผลจาก Docker runner ไม่สำเร็จ กรุณาลองอีกครั้ง",
          });
          return;
        }

        updateQuestionState(questionId, { runResult: data });
      } catch {
        updateQuestionState(questionId, {
          noticeMessage:
            "เชื่อมต่อ Docker runner ไม่ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงาน",
        });
      } finally {
        runningQuestionIdsRef.current.delete(questionId);
        updateQuestionState(questionId, { activeMode: null });
      }
    },
    [
      applyFinalGrade,
      exam,
      examEndTime,
      pollSubmissionStatus,
      section,
      updateQuestionState,
    ],
  );

  const currentQuestion = questions[currentIndex];
  const currentQuestionState =
    stateByQuestion[currentQuestion.id] ??
    createInitialQuestionState(currentQuestion);

  const questionSummaries: QuestionSummary[] = questions.map(
    (question, index) => ({
      id: question.id,
      index,
      title: question.title,
      last: question.last,
      activeMode: stateByQuestion[question.id]?.activeMode ?? null,
    }),
  );

  const runningCount = questionSummaries.filter(
    (summary) => summary.activeMode !== null,
  ).length;

  if (currentQuestion.languages.length === 0) {
    return (
      <main>
        <p>ยังไม่มีภาษาที่รองรับสำหรับข้อนี้</p>
        <Link href="/home">กลับวิชา</Link>
        {questions.map((item, questionIndex) => (
          <button
            key={item.id}
            onClick={() => setCurrentIndex(questionIndex)}
          >
            {item.title}
          </button>
        ))}
      </main>
    );
  }

  return (
    <ExamWorkspace
      key={currentQuestion.id}
      points={currentQuestion.points}
      live={{
        question: currentQuestion,
        questionState: currentQuestionState,
        questionSummaries,
        runningCount,
        index: currentIndex,
        select: handleSelectQuestion,
        count: questions.length,
        section,
        exam,
        remainingSeconds,
        title: paper.title,
        drafts,
        onSaveDraft: handleSaveDraft,
        onUpdateState: updateQuestionState,
        onRunOrSubmit: handleRunOrSubmit,
      }}
    />
  );
}
