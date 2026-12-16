"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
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
    "success" | "execution_error" | "timeout" | "output_limit" | "runner_error";
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

const languageOptions: Record<LanguageId, { label: string; filename: string }> =
  {
    python3: { label: "Python", filename: "main.py" },
    c17: { label: "C", filename: "main.c" },
    cpp17: { label: "C++", filename: "main.cpp" },
    java21: { label: "Java", filename: "Main.java" },
  };

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

type ExamProps = { live: Live; points: number };

export default function ExamWorkspace({ points, live }: ExamProps) {
  const q = live.question;
  const examples = q.examples;
  const first = q.languages[0].id;
  const draftKey = (id: LanguageId) => q.id + "-" + id;
  function starter(id: LanguageId) {
    return live.drafts.get(draftKey(id)) ?? "";
  }
  const [percent, setPercent] = useState<number | null>(null);
  const [submittedCode, setSubmittedCode] = useState("");
  const [showRun, setShowRun] = useState(true);
  const [language, setLanguage] = useState<LanguageId>(first);
  const [code, setCode] = useState(() => starter(first));
  const [activeExample, setActiveExample] = useState(0);
  const [remaining, setRemaining] = useState(
    Math.max(0, Math.ceil((live.end - live.now) / 1000)),
  );
  const [notice, setNotice] = useState("");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [action, setAction] = useState<"run" | "review" | null>(null);
  const expired = remaining === 0;
  const running = action !== null;
  const end = live.end;
  const [resetVersion, setResetVersion] = useState(0);
  const updateCode = useCallback((value: string) => {
    setCode(value);
    setRunResult(null);
    setNotice("");
  }, []);
  const drafts = live.drafts;
  const key = draftKey(language);
  useEffect(() => {
    drafts?.set(key, code);
  }, [drafts, key, code]);
  const languageOption = languageOptions[language];

  useEffect(() => {
    const timer = window.setInterval(
      () => setRemaining(Math.max(0, Math.ceil((end - Date.now()) / 1000))),

      1000,
    );
    return () => window.clearInterval(timer);
  }, [end]);

  function changeLanguage(nextLanguage: LanguageId) {
    setPercent(null);
    setLanguage(nextLanguage);
    setCode(starter(nextLanguage));
    setRunResult(null);
    setNotice("");
  }

  async function runExample(mode: "run" | "review") {
    if (running || expired) return;
    setShowRun(mode === "run");
    setPercent(null);
    setAction(mode);
    setNotice("");
    setRunResult(null);

    try {
      const response = await fetch("/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: live.section,
          exam: live.exam,
          problem: live.question.id,
          language,
          sourceCode: code,
          exampleIndex: activeExample,
          review: mode === "review",
        }),
      });
      if (response.status === 401) {
        setNotice("เซสชันหมดอายุ กรุณาคัดลอกโค้ดไว้แล้วเข้าสู่ระบบอีกครั้ง");
        return;
      }
      if (!response.ok) {
        setNotice(
          response.status === 403
            ? "หมดเวลาสอบหรือไม่มีสิทธิ์เข้ารอบนี้"
            : "ดำเนินการไม่สำเร็จ ตรวจโค้ดแล้วลองอีกครั้ง",
        );
        return;
      }
      if (mode === "review") {
        const grade = await response.json().catch(() => null);
        if (
          response.ok &&
          typeof grade?.percent === "number" &&
          typeof grade.locked === "boolean"
        ) {
          setSubmittedCode(code);
          setPercent(grade.percent);
          live.submitted(grade.locked ? "AC" : "WA");
          setNotice("ส่งแล้ว · " + grade.score + " / " + points + " คะแนน");
        } else if (grade?.pending) {
          live.submitted("PENDING");
          setNotice("บันทึกคำตอบแล้ว ระบบตรวจยังไม่พร้อม กรุณาแจ้งอาจารย์");
        } else {
          setNotice(
            response.status === 409
              ? "กำลังตรวจคำตอบนี้อยู่"
              : "ตรวจคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง",
          );
        }
        return;
      }
      const data = (await response
        .json()
        .catch(() => null)) as RunResult | null;

      if (!data || typeof data.status !== "string") {
        setNotice("รับผลจาก Docker runner ไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }

      setRunResult(data);
    } catch {
      setNotice("เชื่อมต่อ Docker runner ไม่ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงาน");
    } finally {
      setAction(null);
    }
  }

  function resetCode() {
    if (!confirm("ล้างโค้ดของภาษานี้?")) return;
    setResetVersion((version) => version + 1);
    setPercent(null);
    setCode("");
    setRunResult(null);
    setNotice("ล้างโค้ดแล้ว");
  }

  const runStatusText = running
    ? action === "review"
      ? "กำลังรันและรอผลตรวจ"
      : "กำลังรัน"
    : runResult?.status === "success"
      ? "รันสำเร็จ"
      : runResult?.status === "timeout"
        ? "หมดเวลา"
        : runResult?.status === "output_limit"
          ? "ผลลัพธ์เกินขนาด"
          : runResult?.status === "execution_error"
            ? "โปรแกรมจบด้วย error"
            : runResult?.status === "runner_error"
              ? "Docker runner ขัดข้อง"
              : "ยังไม่รัน";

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
            disabled={running}
            onChange={(e) => live.select(+e.target.value)}
          >
            {Array.from({ length: live.count }, (_, i) => (
              <option key={i} value={i}>
                ข้อ {i + 1} / {live.count}
              </option>
            ))}
          </select>
          <span className="ipass-session-chip ipass-session-timer">
            <TimerIcon />
            {formatTime(remaining)}
          </span>
        </div>

        <div className="ipass-exam-header-actions">
          <Link
            href={"/home/courses/" + live.section}
            onClick={(e) => {
              if (!confirm("กลับรายวิชา? โค้ดที่ยังไม่ได้ส่งจะหายไป"))
                e.preventDefault();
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
                {"ข้อ " +
                  (live.index + 1) +
                  " · " +
                  (q.last === "PENDING"
                    ? "รอตรวจ"
                    : q.last
                      ? "ส่งแล้ว"
                      : "ยังไม่ได้ส่ง")}
              </span>
              <span className="ipass-problem-points">{points} คะแนน</span>
            </div>
            <h1 id="problem-title">{q.title}</h1>
            <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
              <p>{q.statement}</p>
              {q.input && (
                <section className="ipass-problem-note">
                  <strong>ข้อมูลเข้า</strong>
                  <p>{q.input}</p>
                </section>
              )}
              {q.output && (
                <section className="ipass-problem-note">
                  <strong>ข้อมูลออก</strong>
                  <p>{q.output}</p>
                </section>
              )}
            </div>
            <section className="ipass-problem-section">
              <h2>{examples.length ? "ตัวอย่างข้อมูล" : "ไม่มีตัวอย่างสาธารณะ"}</h2>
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
                  {q.time} วินาที · {q.memory} MB
                </li>
                <li>
                  {
                    {
                      UNRESTRICTED: "ใช้ไลบรารีได้",
                      NO_LIBRARY: "ห้ามใช้ไลบรารี",
                      STANDARD_ONLY: "เฉพาะไลบรารีมาตรฐาน",
                    }[q.policy]
                  }
                </li>
                {q.libraries.map((l) => (
                  <li key={l.library_name}>
                    {l.rule_type === "ALLOWED" ? "อนุญาต" : "ห้าม"}{" "}
                    {l.library_name}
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
                    disabled={running}
                    value={language}
                    onChange={(event) =>
                      changeLanguage(event.target.value as LanguageId)
                    }
                    aria-label="เลือกภาษาโปรแกรม"
                  >
                    {q.languages.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <CodeEditor
              key={language + resetVersion}
              language={language}
              label={
                q.languages.find((l) => l.id === language)?.label ??
                languageOption.label
              }
              filename={languageOption.filename}
              initialCode={code}
              readOnly={running || expired}
              onChange={updateCode}
            />

            <div className="ipass-editor-actions">
              <div className="ipass-editor-actions-left">
                <button
                  type="button"
                  className="ipass-run-button"
                  onClick={() => runExample("run")}
                  disabled={running || expired || !examples.length}
                >
                  ▶ <span>{action === "run" ? "กำลังรัน..." : "รันตัวอย่าง"}</span>
                </button>
                <button
                  type="button"
                  className="ipass-submit-button-exam"
                  onClick={() => runExample("review")}
                  disabled={running || expired || !code.trim()}
                >
                  {action === "review" ? "กำลังตรวจ..." : "ส่งคำตอบ"}
                </button>
                {percent !== null && code === submittedCode && (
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
                onClick={resetCode}
                disabled={running || expired}
              >
                ล้างโค้ด
              </button>
            </div>
          </div>
          {expired && <p className="ipass-exam-action-notice">หมดเวลาสอบแล้ว</p>}
          {notice && (
            <p className="ipass-exam-action-notice" role="status">
              {notice}
            </p>
          )}

          <section className="ipass-test-results" aria-label="ตัวอย่างและผลการรัน">
            {showRun && (
              <div className="ipass-test-results-heading">
                <div>
                  <h2 id="test-results-title">ผลการรันโค้ด</h2>
                  <p>
                    ทดสอบ ·{" "}
                    {runResult
                      ? `${q.languages.find((l) => l.id === language)?.label ?? languageOption.label} · ${runResult.durationMs} ms`
                      : "เลือกตัวอย่างแล้วกดรัน"}
                  </p>
                </div>
                <span
                  className="ipass-test-results-badge"
                  data-state={
                    !runResult
                      ? "idle"
                      : runResult.status === "success"
                        ? "success"
                        : "error"
                  }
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
              {examples.map((example, index) => (
                <button
                  type="button"
                  role="tab"
                  disabled={running}
                  aria-selected={activeExample === index}
                  className="ipass-test-tab"
                  key={example.name}
                  onClick={() => {
                    setShowRun(true);
                    setActiveExample(index);
                    setRunResult(null);
                    setNotice("");
                  }}
                >
                  {example.name}
                </button>
              ))}
            </div>
            {showRun && examples[activeExample] && (
              <div className="ipass-test-case-detail" role="tabpanel">
                <div className="ipass-test-value">
                  <span>ข้อมูลเข้า (Input)</span>
                  <code>{examples[activeExample].input}</code>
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
                  <code>{examples[activeExample].output}</code>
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
