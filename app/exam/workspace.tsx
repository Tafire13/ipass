"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { examples } from "./examples";
import "./exam-layout.css";

export type LanguageId = "python3" | "c17" | "cpp17" | "java21";

const CodeEditor = dynamic(() => import("./code-editor"), {
  ssr: false,
  loading: () => <div className="ipass-editor-window" role="status">กำลังโหลดตัวแก้ไขโค้ด…</div>,
});

type RunResult = {
  status: "success" | "execution_error" | "timeout" | "output_limit" | "runner_error";
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

const languageOptions: Record<LanguageId, { label: string; filename: string }> = {
  python3: { label: "Python 3", filename: "main.py" },
  c17: { label: "C 17", filename: "main.c" },
  cpp17: { label: "C++ 17", filename: "main.cpp" },
  java21: { label: "Java 21", filename: "Main.java" },
};

const starterCodeByLanguage: Record<LanguageId, string> = {
  python3: `def solve():
    a, b = map(int, input().split())
    print(a + b)

solve()`,
  c17: `#include <stdio.h>

int main(void) {
    int a, b;
    if (scanf("%d %d", &a, &b) != 2) return 1;
    printf("%d\\n", a + b);
    return 0;
}`,
  cpp17: `#include <iostream>
using namespace std;

int main() {
    int a, b;
    cin >> a >> b;
    cout << a + b << "\\n";
    return 0;
}`,
  java21: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner input = new Scanner(System.in);
        int a = input.nextInt();
        int b = input.nextInt();
        System.out.println(a + b);
    }
}`,
};

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining].map((part) => String(part).padStart(2, "0")).join(":");
}

type ExamProps = { initialAward: number | null; points: number };

export default function ExamWorkspace({ initialAward, points }: ExamProps) {
  const [percent, setPercent] = useState(initialAward);
  const [submittedCode, setSubmittedCode] = useState("");
  const [locked, setLocked] = useState(initialAward !== null);
  const [showRun, setShowRun] = useState(initialAward === null);
  const [language, setLanguage] = useState<LanguageId>("python3");
  const [code, setCode] = useState(starterCodeByLanguage.python3);
  const [activeExample, setActiveExample] = useState(0);
  const [remaining, setRemaining] = useState(1 * 3600 + 42 * 60 + 13);
  const [notice, setNotice] = useState("");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [action, setAction] = useState<"run" | "review" | null>(null);
  const running = action !== null;
  const [resetVersion, setResetVersion] = useState(0);
  const updateCode = useCallback((value: string) => {
    setCode(value);
    setRunResult(null);
    setNotice("");
  }, []);
  const languageOption = languageOptions[language];

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining((time) => Math.max(0, time - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function changeLanguage(nextLanguage: LanguageId) {
    if (!locked) setPercent(null);
    setLanguage(nextLanguage);
    setCode(starterCodeByLanguage[nextLanguage]);
    setRunResult(null);
    setNotice("");
  }

  async function runExample(mode: "run" | "review") {
    if (running || (mode === "review" && locked)) return;
    setShowRun(mode === "run");
    if (!locked) setPercent(null);
    setAction(mode);
    setNotice("");
    setRunResult(null);

    try {
      const response = await fetch("/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, sourceCode: code, exampleIndex: activeExample, review: mode === "review" }),
      });
      if (response.status === 401) {
        setNotice("เซสชันหมดอายุ กรุณาคัดลอกโค้ดไว้แล้วเข้าสู่ระบบอีกครั้ง");
        return;
      }
      if (mode === "review") {
        const grade = await response.json().catch(() => null);
        if (response.ok && typeof grade?.percent === "number" && typeof grade.locked === "boolean") {
          setSubmittedCode(code);
          setPercent(grade.percent);
          setLocked(grade.locked);
        } else {
          setNotice(response.status === 409 ? "กำลังตรวจคำตอบนี้อยู่" : "ตรวจคำตอบไม่สำเร็จ กรุณาลองอีกครั้ง");
        }
        return;
      }
      const data = (await response.json().catch(() => null)) as RunResult | null;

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
    if (!locked) setPercent(null);
    setResetVersion(version => version + 1);
    setCode(starterCodeByLanguage[language]);
    setRunResult(null);
    setNotice("คืนค่าโค้ดเริ่มต้นแล้ว");
  }

  const runStatusText = running
    ? (action === "review" ? "กำลังรันและรอผลตรวจ" : "กำลังรัน")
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
          <span className="ipass-exam-brand-mark" aria-hidden="true">&lt;/&gt;</span>
          <span><strong>IPASS</strong><small>ระบบจัดการสอบ</small></span>
        </div>

        <div className="ipass-exam-session-meta">
          <span className="ipass-session-chip"><span className="ipass-session-dot" />สอบกลางภาค</span>
          <span className="ipass-session-chip">ข้อ 1 / 10</span>
          <span className="ipass-session-chip ipass-session-timer"><TimerIcon />{formatTime(remaining)}</span>
        </div>

        <div className="ipass-exam-header-actions">
          <span className="ipass-exam-mode-label">โหมดตัวอย่าง</span>
          <span className="ipass-exam-user-avatar" aria-label="ผู้ใช้งาน">น</span>
        </div>
      </header>

      <div className="ipass-exam-workspace-grid">
        <aside className="ipass-problem-panel" aria-labelledby="problem-title">
          <div className="ipass-problem-scroll">
            <div className="ipass-problem-kicker-row">
              <span className="ipass-problem-kicker">ข้อ 01 · คณิตศาสตร์</span>
              <span className="ipass-problem-points">{points} คะแนน</span>
            </div>
            <h1 id="problem-title">ผลรวมของสองจำนวน</h1>
            <p className="ipass-problem-intro">
              เขียนโปรแกรมรับจำนวนเต็มสองจำนวน แล้วแสดงผลรวมของตัวเลขทั้งสอง
              เพื่อฝึกการรับข้อมูลและการคำนวณเบื้องต้น
            </p>

            <section className="ipass-problem-note" aria-label="สิ่งที่ต้องทำ">
              <strong>สิ่งที่ต้องทำ</strong>
              <p>อ่านจำนวนเต็ม 2 จำนวนจากบรรทัดเดียว แล้วพิมพ์ผลบวกออกทางหน้าจอ</p>
            </section>

            <section className="ipass-problem-section">
              <h2>ตัวอย่างข้อมูล</h2>
              <div className="ipass-problem-examples">
                <table>
                  <thead><tr><th scope="col">ตัวอย่าง</th><th scope="col">Input</th><th scope="col">Output</th></tr></thead>
                  <tbody>
                    {examples.map(example => (
                      <tr key={example.name}>
                        <th scope="row">{example.name}</th>
                        <td><code>{example.input}</code></td>
                        <td><code>{example.output}</code></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="ipass-problem-section ipass-constraints-section">
              <h2>ข้อกำหนด</h2>
              <ul>
                <li>รับข้อมูลเป็นจำนวนเต็ม 2 จำนวน คั่นด้วยช่องว่าง</li>
                <li>−10<sup>9</sup> ≤ A, B ≤ 10<sup>9</sup></li>
                <li>แสดงผลลัพธ์เป็นจำนวนเต็ม 1 บรรทัด</li>
              </ul>
            </section>
          </div>
        </aside>

        <section className="ipass-coding-panel" aria-label="พื้นที่เขียนโปรแกรม">
          <div className="ipass-coding-studio">
            <div className="ipass-coding-toolbar">
              <div className="ipass-coding-heading"><span className="ipass-coding-heading-icon" aria-hidden="true">&lt;/&gt;</span><strong>พื้นที่เขียนโค้ด</strong></div>
              <div className="ipass-coding-settings">
                <label className="ipass-setting-select"><span>ภาษา</span>
                  <select disabled={running} value={language} onChange={(event) => changeLanguage(event.target.value as LanguageId)} aria-label="เลือกภาษาโปรแกรม">
                    {Object.entries(languageOptions).map(([id, option]) => <option value={id} key={id}>{option.label}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <CodeEditor
              key={language + resetVersion}
              language={language}
              label={languageOption.label}
              filename={languageOption.filename}
              initialCode={code}
              readOnly={running}
              onChange={updateCode}
            />

            <div className="ipass-editor-actions">
              <div className="ipass-editor-actions-left">
                <button type="button" className="ipass-run-button" onClick={() => runExample("run")} disabled={running}>▶ <span>{action === "run" ? "กำลังรัน..." : "รันตัวอย่าง"}</span></button>
                {!locked && (
                  <button type="button" className="ipass-submit-button-exam" onClick={() => runExample("review")} disabled={running}>
                    {action === "review" ? "กำลังตรวจ..." : "ส่งคำตอบให้ LLM ตรวจ"}
                  </button>
                )}
                {percent !== null && (locked || code === submittedCode) && <output className="ipass-percent" aria-label="เปอร์เซ็นต์ความถูกต้อง">{percent}%</output>}
              </div>
              <button type="button" className="ipass-reset-button" onClick={resetCode} disabled={running}>คืนค่าเริ่มต้น</button>
            </div>
          </div>
          {notice && <p className="ipass-exam-action-notice" role="status">{notice}</p>}

          <section className="ipass-test-results" aria-label="ตัวอย่างและผลการรัน">
            {showRun && <div className="ipass-test-results-heading">
              <div>
                <h2 id="test-results-title">ผลการรันโค้ด</h2>
                <p>Docker ในเครื่อง · {runResult ? `${languageOption.label} · ${runResult.durationMs} ms` : "เลือกตัวอย่างแล้วกดรัน"}</p>
              </div>
              <span className="ipass-test-results-badge" data-state={!runResult ? "idle" : runResult.status === "success" ? "success" : "error"}>
                {runStatusText}
              </span>
            </div>}
            <div className="ipass-test-tabs" role="tablist" aria-label="กรณีตัวอย่าง">
              {examples.map((example, index) => (
                <button
                  type="button"
                  role="tab"
                  disabled={running}
                  aria-selected={activeExample === index}
                  className="ipass-test-tab"
                  key={example.name}
                  onClick={() => { setShowRun(true); setActiveExample(index); setRunResult(null); setNotice(""); }}
                >
                  {example.name}
                </button>
              ))}
            </div>
            {showRun && <div className="ipass-test-case-detail" role="tabpanel">
              <div className="ipass-test-value"><span>ข้อมูลเข้า (Input)</span><code>{examples[activeExample].input}</code></div>
              <div className="ipass-test-value"><span>ผลที่ได้ (Output)</span><code>{runResult ? runResult.stdout || "(ไม่มี stdout)" : "ยังไม่มีผลลัพธ์"}</code></div>
              <div className="ipass-test-value"><span>ผลที่คาดหวัง</span><code>{examples[activeExample].output}</code></div>
            </div>}
            {runResult?.stderr && <pre className="ipass-test-stderr" aria-label="stderr จาก Docker">{runResult.stderr}</pre>}
            {runResult?.error && <p className="ipass-test-run-error" role="alert">{runResult.error}</p>}
          </section>
        </section>
      </div>
    </main>
  );
}

function TimerIcon() {
  return <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.4" /><path d="M8 5.5v3l2 1.3M6 1.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
