"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type {
  LanguageId,
  Live,
  QuestionSummary,
  RunMode,
  RunResult,
} from "./live-workspace";
import "./exam-layout.css";

export type { LanguageId };

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => (
    <div className="ipass-editor-window" role="status">
      กำลังโหลดตัวแก้ไขโค้ด…
    </div>
  ),
});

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
  activeMode: RunMode | null,
  runResult: RunResult | null,
): string {
  if (isRunning) {
    return activeMode === "review" ? "กำลังรันและรอผลตรวจ" : "กำลังรัน";
  }

  switch (runResult?.status) {
    case "success":
      return "รันสำเร็จ";
    case "compile_error":
      return "คอมไพล์ไม่ผ่าน";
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

function getSubmissionStatusLabel(
  lastStatus: string | null,
  activeMode: RunMode | null,
): string {
  if (activeMode === "review") {
    return "กำลังตรวจ…";
  }
  if (lastStatus === "PENDING") {
    return "รอตรวจ";
  }
  if (lastStatus) {
    return "ส่งแล้ว";
  }
  return "ยังไม่ได้ส่ง";
}

function formatQuestionOptionLabel(
  summary: QuestionSummary,
  totalCount: number,
): string {
  const baseLabel = `ข้อ ${summary.index + 1} / ${totalCount}`;

  if (summary.activeMode === "review") {
    return `${baseLabel} · กำลังตรวจ…`;
  }
  if (summary.activeMode === "run") {
    return `${baseLabel} · กำลังรัน…`;
  }
  if (summary.last === "PENDING") {
    return `${baseLabel} · รอตรวจ`;
  }
  if (summary.last) {
    return `${baseLabel} · ส่งแล้ว`;
  }
  return baseLabel;
}

export default function ExamWorkspace({ points, live }: ExamWorkspaceProps) {
  const {
    question,
    questionState,
    questionSummaries,
    runningCount,
    remainingSeconds,
    drafts,
    onUpdateState,
    onRunOrSubmit,
  } = live;

  const examples = question.examples;
  const {
    selectedLanguage,
    activeExampleIndex,
    activeMode,
    showRunPanel,
    runResult,
    noticeMessage,
    percent,
    submittedCode,
    submittedLanguage,
  } = questionState;

  const isExpired = remainingSeconds === 0;
  const isRunning = activeMode !== null;

  function buildDraftKey(languageId: LanguageId): string {
    return `${question.id}-${languageId}`;
  }

  function getSavedDraft(languageId: LanguageId): string {
    return drafts.get(buildDraftKey(languageId)) ?? "";
  }

  const [sourceCode, setSourceCode] = useState(() =>
    getSavedDraft(selectedLanguage),
  );
  const [resetVersion, setResetVersion] = useState(0);

  const handleCodeChange = useCallback(
    (nextCode: string) => {
      setSourceCode(nextCode);
      onUpdateState(question.id, { runResult: null, noticeMessage: "" });
    },
    [onUpdateState, question.id],
  );

  // เก็บร่างโค้ดของแต่ละข้อ/แต่ละภาษาไว้ในหน่วยความจำระหว่างสลับข้อ
  const currentDraftKey = buildDraftKey(selectedLanguage);
  useEffect(() => {
    drafts.set(currentDraftKey, sourceCode);
  }, [drafts, currentDraftKey, sourceCode]);

  const currentLanguageOption = LANGUAGE_OPTIONS[selectedLanguage];
  const currentLanguageLabel =
    question.languages.find((item) => item.id === selectedLanguage)?.label ??
    currentLanguageOption.label;

  function handleLanguageChange(nextLanguage: LanguageId) {
    setSourceCode(getSavedDraft(nextLanguage));
    onUpdateState(question.id, {
      selectedLanguage: nextLanguage,
      runResult: null,
      noticeMessage: "",
    });
  }

  function handleActionClick(mode: RunMode) {
    if (isRunning || isExpired) {
      return;
    }

    void onRunOrSubmit({
      questionId: question.id,
      points,
      mode,
      language: selectedLanguage,
      sourceCode,
      exampleIndex: activeExampleIndex,
    });
  }

  function handleResetCode() {
    if (!confirm("ล้างโค้ดของภาษานี้?")) {
      return;
    }

    setResetVersion((version) => version + 1);
    setSourceCode("");
    onUpdateState(question.id, {
      percent: null,
      runResult: null,
      noticeMessage: "ล้างโค้ดแล้ว",
    });
  }

  const runStatusText = getRunStatusText(isRunning, activeMode, runResult);
  const runBadgeState = !runResult
    ? "idle"
    : runResult.status === "success"
      ? "success"
      : "error";

  const activeExample = examples[activeExampleIndex];
  const showScoreBadge =
    percent !== null &&
    sourceCode === submittedCode &&
    selectedLanguage === submittedLanguage;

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

          {/* เปิดให้สลับไปทำข้ออื่นได้ตลอดแม้จะมีข้ออื่นกำลังตรวจอยู่ในเบื้องหลัง */}
          <select
            className="ipass-session-chip"
            aria-label="เลือกข้อ"
            value={live.index}
            onChange={(event) => live.select(Number(event.target.value))}
          >
            {questionSummaries.map((summary) => (
              <option key={summary.id} value={summary.index}>
                {formatQuestionOptionLabel(summary, live.count)}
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
              const warning =
                runningCount > 0
                  ? `ยังมี ${runningCount} ข้อที่กำลังตรวจอยู่ และโค้ดที่ยังไม่ได้ส่งจะหายไป ต้องการกลับรายวิชาหรือไม่?`
                  : "กลับรายวิชา? โค้ดที่ยังไม่ได้ส่งจะหายไป";

              if (!confirm(warning)) {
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
                ข้อ {live.index + 1} ·{" "}
                {getSubmissionStatusLabel(question.last, activeMode)}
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
                  onClick={() => handleActionClick("run")}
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
                  onClick={() => handleActionClick("review")}
                  disabled={isRunning || isExpired || !sourceCode.trim()}
                >
                  {activeMode === "review" ? "กำลังตรวจ..." : "ส่งคำตอบ"}
                </button>

                {showScoreBadge && (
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
                    onUpdateState(question.id, {
                      showRunPanel: true,
                      activeExampleIndex: exampleIndex,
                      runResult: null,
                      noticeMessage: "",
                    });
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
