"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Live } from "./live-workspace";
import "./exam-layout.css";

export type LanguageId = "python3" | "c17" | "cpp17" | "java21";

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => (
    <div className="ipass-editor-window" role="status">
      กำลังโหลดตัวแก้ไขโค้ด…
    </div>
  ),
});

type RunResult = {
  status:
    | "success"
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

type ExamWorkspaceProps = {
  live: Live;
  points: number;
};

const LANGUAGE_OPTIONS: Record<LanguageId, { label: string; filename: string }> =
  {
    python3: { label: "Python", filename: "main.py" },
    c17: { label: "C", filename: "main.c" },
    cpp17: { label: "C++", filename: "main.cpp" },
    java21: { label: "Java", filename: "Main.java" },
  };

const LIBRARY_POLICY_LABELS: Record<string, string> = {
  UNRESTRICTED: "ใช้ไลบรารีได้",
  NO_LIBRARY: "ห้ามใช้ไลบรารี",
  STANDARD_ONLY: "เฉพาะไลบรารีมาตรฐาน",
};

function formatCountdown(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function getRunStatusText(
  isRunning: boolean,
  activeMode: "run" | "review" | null,
  runResult: RunResult | null,
): string {
  if (isRunning) {
    return activeMode === "review" ? "กำลังรันและรอผลตรวจ" : "กำลังรัน";
  }

  switch (runResult?.status) {
    case "success":
      return "รันสำเร็จ";
    case "timeout":
      return "หมดเวลา";
    case "output_limit":
      return "ผลลัพธ์เกินขนาด";
    case "execution_error":
      return "โปรแกรมจบด้วย error";
    case "runner_error":
      return "Docker runner ขัดข้อง";
    default:
      return "ยังไม่รัน";
  }
}

function getSubmissionStatusLabel(lastStatus: string | null): string {
  if (lastStatus === "PENDING") {
    return "รอตรวจ";
  }
  if (lastStatus) {
    return "ส่งแล้ว";
  }
  return "ยังไม่ได้ส่ง";
}

export default function ExamWorkspace({ points, live }: ExamWorkspaceProps) {
  const question = live.question;
  const examples = question.examples;
  const defaultLanguage = question.languages[0].id;

  function buildDraftKey(languageId: LanguageId): string {
    return `${question.id}-${languageId}`;
  }

  function getSavedDraft(languageId: LanguageId): string {
    return live.drafts.get(buildDraftKey(languageId)) ?? "";
  }

  const [percent, setPercent] = useState<number | null>(null);
  const [submittedCode, setSubmittedCode] = useState("");
  const [showRunPanel, setShowRunPanel] = useState(true);
  const [selectedLanguage, setSelectedLanguage] =
    useState<LanguageId>(defaultLanguage);
  const [sourceCode, setSourceCode] = useState(() =>
    getSavedDraft(defaultLanguage),
  );
  const [activeExampleIndex, setActiveExampleIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(() =>
    Math.max(0, Math.ceil((live.end - live.now) / 1000)),
  );
  const [noticeMessage, setNoticeMessage] = useState("");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [activeMode, setActiveMode] = useState<"run" | "review" | null>(null);
  const [resetVersion, setResetVersion] = useState(0);

  const isExpired = remainingSeconds === 0;
  const isRunning = activeMode !== null;

  const handleCodeChange = useCallback((nextCode: string) => {
    setSourceCode(nextCode);
    setRunResult(null);
    setNoticeMessage("");
  }, []);

  // เก็บร่างโค้ดของแต่ละข้อ/แต่ละภาษาไว้ในหน่วยความจำระหว่างสลับข้อ
  const drafts = live.drafts;
  const currentDraftKey = buildDraftKey(selectedLanguage);
  useEffect(() => {
    drafts.set(currentDraftKey, sourceCode);
  }, [drafts, currentDraftKey, sourceCode]);

  // นับถอยหลังเวลาสอบทุก 1 วินาที
  const examEndTime = live.end;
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

  const currentLanguageOption = LANGUAGE_OPTIONS[selectedLanguage];
  const currentLanguageLabel =
    question.languages.find((item) => item.id === selectedLanguage)?.label ??
    currentLanguageOption.label;

  function handleLanguageChange(nextLanguage: LanguageId) {
    setPercent(null);
    setSelectedLanguage(nextLanguage);
    setSourceCode(getSavedDraft(nextLanguage));
    setRunResult(null);
    setNoticeMessage("");
  }

  async function handleRunOrSubmit(mode: "run" | "review") {
    if (isRunning || isExpired) {
      return;
    }

    setShowRunPanel(mode === "run");
    setPercent(null);
    setActiveMode(mode);
    setNoticeMessage("");
    setRunResult(null);

    try {
      const response = await fetch("/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: live.section,
          exam: live.exam,
          problem: question.id,
          language: selectedLanguage,
          sourceCode,
          exampleIndex: activeExampleIndex,
          review: mode === "review",
        }),
      });

      if (response.status === 401) {
        setNoticeMessage(
          "เซสชันหมดอายุ กรุณาคัดลอกโค้ดไว้แล้วเข้าสู่ระบบอีกครั้ง",
        );
        return;
      }

      if (!response.ok) {
        setNoticeMessage(
          response.status === 403
            ? "หมดเวลาสอบหรือไม่มีสิทธิ์เข้ารอบนี้"
            : "ดำเนินการไม่สำเร็จ ตรวจโค้ดแล้วลองอีกครั้ง",
        );
        return;
      }

      if (mode === "review") {
        const grade = await response.json().catch(() => null);

        if (
          typeof grade?.percent === "number" &&
          typeof grade?.locked === "boolean"
        ) {
          setSubmittedCode(sourceCode);
          setPercent(grade.percent);
          live.submitted(grade.locked ? "AC" : "WA");
          setNoticeMessage(`ส่งแล้ว · ${grade.score} / ${points} คะแนน`);
        } else if (grade?.pending) {
          live.submitted("PENDING");
          setNoticeMessage(
            "บันทึกคำตอบแล้ว ระบบตรวจยังไม่พร้อม กรุณาแจ้งอาจารย์",
          );
        } else {
          setNoticeMessage("ตรวจคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง");
        }
        return;
      }

      const data = (await response
        .json()
        .catch(() => null)) as RunResult | null;

      if (!data || typeof data.status !== "string") {
        setNoticeMessage("รับผลจาก Docker runner ไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }

      setRunResult(data);
    } catch {
      setNoticeMessage(
        "เชื่อมต่อ Docker runner ไม่ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงาน",
      );
    } finally {
      setActiveMode(null);
    }
  }

  function handleResetCode() {
    if (!confirm("ล้างโค้ดของภาษานี้?")) {
      return;
    }

    setResetVersion((version) => version + 1);
    setPercent(null);
    setSourceCode("");
    setRunResult(null);
    setNoticeMessage("ล้างโค้ดแล้ว");
  }

  const runStatusText = getRunStatusText(isRunning, activeMode, runResult);
  const runBadgeState = !runResult
    ? "idle"
    : runResult.status === "success"
      ? "success"
      : "error";

  const activeExample = examples[activeExampleIndex];

  return (
    <main className="ipass-exam-workspace">
      <header className="ipass-exam-workspace-header">
        <div className="ipass-exam-brand">
          <span className="ipass-exam-brand-mark" aria-hidden="true">
            &lt;/&gt;
          </span>
          <span>
            <strong>IPASS</strong>
            <small>ระบบจัดการสอบ</small>
          </span>
        </div>

        <div className="ipass-exam-session-meta">
          <span className="ipass-session-chip">
            <span className="ipass-session-dot" />
            {live.title}
          </span>

          <select
            className="ipass-session-chip"
            aria-label="เลือกข้อ"
            value={live.index}
            disabled={isRunning}
            onChange={(event) => live.select(Number(event.target.value))}
          >
            {Array.from({ length: live.count }, (_, questionIndex) => (
              <option key={questionIndex} value={questionIndex}>
                ข้อ {questionIndex + 1} / {live.count}
              </option>
            ))}
          </select>

          <span className="ipass-session-chip ipass-session-timer">
            <TimerIcon />
            {formatCountdown(remainingSeconds)}
          </span>
        </div>

        <div className="ipass-exam-header-actions">
          <Link
            href={`/home/courses/${live.section}`}
            onClick={(event) => {
              if (!confirm("กลับรายวิชา? โค้ดที่ยังไม่ได้ส่งจะหายไป")) {
                event.preventDefault();
              }
            }}
          >
            กลับรายวิชา
          </Link>
        </div>
      </header>

      <div className="ipass-exam-workspace-grid">
        <aside className="ipass-problem-panel" aria-labelledby="problem-title">
          <div className="ipass-problem-scroll">
            <div className="ipass-problem-kicker-row">
              <span className="ipass-problem-kicker">
                ข้อ {live.index + 1} · {getSubmissionStatusLabel(question.last)}
              </span>
              <span className="ipass-problem-points">{points} คะแนน</span>
            </div>

            <h1 id="problem-title">{question.title}</h1>

            <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              <p>{question.statement}</p>

              {question.input && (
                <section className="ipass-problem-note">
                  <strong>ข้อมูลเข้า</strong>
                  <p>{question.input}</p>
                </section>
              )}

              {question.output && (
                <section className="ipass-problem-note">
                  <strong>ข้อมูลออก</strong>
                  <p>{question.output}</p>
                </section>
              )}
            </div>

            <section className="ipass-problem-section">
              <h2>
                {examples.length > 0
                  ? "ตัวอย่างข้อมูล"
                  : "ไม่มีตัวอย่างสาธารณะ"}
              </h2>
              <div className="ipass-problem-examples">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">ตัวอย่าง</th>
                      <th scope="col">Input</th>
                      <th scope="col">Output</th>
                    </tr>
                  </thead>
                  <tbody>
                    {examples.map((example) => (
                      <tr key={example.name}>
                        <th scope="row">{example.name}</th>
                        <td>
                          <code>{example.input}</code>
                        </td>
                        <td>
                          <code>{example.output}</code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="ipass-problem-section ipass-constraints-section">
              <h2>ข้อกำหนด</h2>
              <ul>
                <li>
                  {question.time} วินาที · {question.memory} MB
                </li>
                <li>{LIBRARY_POLICY_LABELS[question.policy]}</li>
                {question.libraries.map((libraryRule) => (
                  <li key={libraryRule.library_name}>
                    {libraryRule.rule_type === "ALLOWED" ? "อนุญาต" : "ห้าม"}{" "}
                    {libraryRule.library_name}
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </aside>

        <section className="ipass-coding-panel" aria-label="พื้นที่เขียนโปรแกรม">
          <div className="ipass-coding-studio">
            <div className="ipass-coding-toolbar">
              <div className="ipass-coding-heading">
                <span className="ipass-coding-heading-icon" aria-hidden="true">
                  &lt;/&gt;
                </span>
                <strong>พื้นที่เขียนโค้ด</strong>
              </div>

              <div className="ipass-coding-settings">
                <label className="ipass-setting-select">
                  <span>ภาษา</span>
                  <select
                    disabled={isRunning}
                    value={selectedLanguage}
                    onChange={(event) =>
                      handleLanguageChange(event.target.value as LanguageId)
                    }
                    aria-label="เลือกภาษาโปรแกรม"
                  >
                    {question.languages.map((languageOption) => (
                      <option key={languageOption.id} value={languageOption.id}>
                        {languageOption.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <CodeEditor
              key={`${selectedLanguage}-${resetVersion}`}
              language={selectedLanguage}
              label={currentLanguageLabel}
              filename={currentLanguageOption.filename}
              initialCode={sourceCode}
              readOnly={isRunning || isExpired}
              onChange={handleCodeChange}
            />

            <div className="ipass-editor-actions">
              <div className="ipass-editor-actions-left">
                <button
                  type="button"
                  className="ipass-run-button"
                  onClick={() => handleRunOrSubmit("run")}
                  disabled={isRunning || isExpired || examples.length === 0}
                >
                  ▶{" "}
                  <span>
                    {activeMode === "run" ? "กำลังรัน..." : "รันตัวอย่าง"}
                  </span>
                </button>

                <button
                  type="button"
                  className="ipass-submit-button-exam"
                  onClick={() => handleRunOrSubmit("review")}
                  disabled={isRunning || isExpired || !sourceCode.trim()}
                >
                  {activeMode === "review" ? "กำลังตรวจ..." : "ส่งคำตอบ"}
                </button>

                {percent !== null && sourceCode === submittedCode && (
                  <output
                    className="ipass-percent"
                    aria-label="เปอร์เซ็นต์ความถูกต้อง"
                  >
                    {percent}%
                  </output>
                )}
              </div>

              <button
                type="button"
                className="ipass-reset-button"
                onClick={handleResetCode}
                disabled={isRunning || isExpired}
              >
                ล้างโค้ด
              </button>
            </div>
          </div>

          {isExpired && (
            <p className="ipass-exam-action-notice">หมดเวลาสอบแล้ว</p>
          )}

          {noticeMessage && (
            <p className="ipass-exam-action-notice" role="status">
              {noticeMessage}
            </p>
          )}

          <section
            className="ipass-test-results"
            aria-label="ตัวอย่างและผลการรัน"
          >
            {showRunPanel && (
              <div className="ipass-test-results-heading">
                <div>
                  <h2 id="test-results-title">ผลการรันโค้ด</h2>
                  <p>
                    ทดสอบ ·{" "}
                    {runResult
                      ? `${currentLanguageLabel} · ${runResult.durationMs} ms`
                      : "เลือกตัวอย่างแล้วกดรัน"}
                  </p>
                </div>
                <span
                  className="ipass-test-results-badge"
                  data-state={runBadgeState}
                >
                  {runStatusText}
                </span>
              </div>
            )}

            <div
              className="ipass-test-tabs"
              role="tablist"
              aria-label="กรณีตัวอย่าง"
            >
              {examples.map((example, exampleIndex) => (
                <button
                  type="button"
                  role="tab"
                  disabled={isRunning}
                  aria-selected={activeExampleIndex === exampleIndex}
                  className="ipass-test-tab"
                  key={example.name}
                  onClick={() => {
                    setShowRunPanel(true);
                    setActiveExampleIndex(exampleIndex);
                    setRunResult(null);
                    setNoticeMessage("");
                  }}
                >
                  {example.name}
                </button>
              ))}
            </div>

            {showRunPanel && activeExample && (
              <div className="ipass-test-case-detail" role="tabpanel">
                <div className="ipass-test-value">
                  <span>ข้อมูลเข้า (Input)</span>
                  <code>{activeExample.input}</code>
                </div>
                <div className="ipass-test-value">
                  <span>ผลที่ได้ (Output)</span>
                  <code>
                    {runResult
                      ? runResult.stdout || "(ไม่มี stdout)"
                      : "ยังไม่มีผลลัพธ์"}
                  </code>
                </div>
                <div className="ipass-test-value">
                  <span>ผลที่คาดหวัง</span>
                  <code>{activeExample.output}</code>
                </div>
              </div>
            )}

            {runResult?.stderr && (
              <pre className="ipass-test-stderr" aria-label="stderr จาก Docker">
                {runResult.stderr}
              </pre>
            )}

            {runResult?.error && (
              <p className="ipass-test-run-error" role="alert">
                {runResult.error}
              </p>
            )}
          </section>
        </section>
      </div>
    </main>
  );
}

function TimerIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8 5.5v3l2 1.3M6 1.5h4"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
