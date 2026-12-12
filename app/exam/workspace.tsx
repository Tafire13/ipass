"use client";

import { useEffect, useState } from "react";

type LanguageId = "python3" | "c17" | "cpp17" | "java21";

type RunResult = {
  status: "success" | "execution_error" | "timeout" | "output_limit" | "runner_error";
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

const languageOptions: Record<LanguageId, { label: string; extension: string; marker: string }> = {
  python3: { label: "Python 3", extension: "py", marker: "Py" },
  c17: { label: "C 17", extension: "c", marker: "C" },
  cpp17: { label: "C++ 17", extension: "cpp", marker: "C++" },
  java21: { label: "Java 21", extension: "java", marker: "Jv" },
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

const examples = [
  { name: "ตัวอย่าง 1", input: "3 5", output: "8" },
  { name: "ตัวอย่าง 2", input: "-4 7", output: "3" },
  { name: "ตัวอย่าง 3", input: "0 0", output: "0" },
];

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remaining = seconds % 60;
  return [hours, minutes, remaining].map((part) => String(part).padStart(2, "0")).join(":");
}

export default function ExamWorkspace() {
  const [language, setLanguage] = useState<LanguageId>("python3");
  const [code, setCode] = useState(starterCodeByLanguage.python3);
  const [activeExample, setActiveExample] = useState(0);
  const [remaining, setRemaining] = useState(1 * 3600 + 42 * 60 + 13);
  const [notice, setNotice] = useState("");
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const lineCount = Math.max(1, code.split("\n").length);
  const languageOption = languageOptions[language];

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining((time) => Math.max(0, time - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  function changeLanguage(nextLanguage: LanguageId) {
    setLanguage(nextLanguage);
    setCode(starterCodeByLanguage[nextLanguage]);
    setRunResult(null);
    setNotice("");
  }

  async function runExample() {
    setRunning(true);
    setNotice("");
    setRunResult(null);

    try {
      const response = await fetch("/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, sourceCode: code, stdin: `${examples[activeExample].input}\n` }),
      });
      const data = (await response.json().catch(() => null)) as RunResult | null;

      if (!data || typeof data.status !== "string") {
        setNotice("รับผลจาก Docker runner ไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }

      setRunResult(data);
    } catch {
      setNotice("เชื่อมต่อ Docker runner ไม่ได้ กรุณาตรวจสอบว่าเซิร์ฟเวอร์กำลังทำงาน");
    } finally {
      setRunning(false);
    }
  }

  function resetCode() {
    setCode(starterCodeByLanguage[language]);
    setRunResult(null);
    setNotice("คืนค่าโค้ดเริ่มต้นแล้ว");
  }

  const runStatusText = running
    ? "กำลังรัน"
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
    <main className="exam-workspace">
      <header className="exam-workspace-header">
        <div className="exam-brand">
          <span className="exam-brand-mark" aria-hidden="true">&lt;/&gt;</span>
          <span><strong>IPASS</strong><small>ระบบจัดการสอบ</small></span>
        </div>

        <div className="exam-session-meta">
          <span className="session-chip"><span className="session-dot" />สอบกลางภาค</span>
          <span className="session-chip">ข้อ 1 / 10</span>
          <span className="session-chip session-timer"><TimerIcon />{formatTime(remaining)}</span>
        </div>

        <div className="exam-header-actions">
          <span className="exam-mode-label">โหมดตัวอย่าง</span>
          <span className="exam-user-avatar" aria-label="ผู้ใช้งาน">น</span>
        </div>
      </header>

      <div className="exam-workspace-grid">
        <aside className="problem-panel" aria-labelledby="problem-title">
          <div className="problem-scroll">
            <div className="problem-kicker-row">
              <span className="problem-kicker">Array <span>·</span> คะแนนเต็ม 100 คะแนน</span>
              <span className="problem-watermark" aria-hidden="true">01</span>
            </div>
            <h1 id="problem-title">1. ผลรวมของสองจำนวน</h1>
            <p className="problem-intro">
              เขียนโปรแกรมรับจำนวนเต็มสองจำนวน แล้วแสดงผลรวมของตัวเลขทั้งสอง
              เพื่อฝึกการรับข้อมูลและการคำนวณเบื้องต้น
            </p>

            <section className="problem-note" aria-label="สิ่งที่ต้องทำ">
              <strong>สิ่งที่ต้องทำ</strong>
              <p>อ่านจำนวนเต็ม 2 จำนวนจากบรรทัดเดียว แล้วพิมพ์ผลบวกออกทางหน้าจอ</p>
            </section>

            <section className="problem-section">
              <div className="problem-section-heading"><h2>ตัวอย่าง</h2><span>Input / Output</span></div>
              {examples.slice(0, 2).map((example) => (
                <article className="problem-example" key={example.name}>
                  <h3>{example.name}</h3>
                  <div><span>Input</span><code>{example.input}</code></div>
                  <div><span>Output</span><code>{example.output}</code></div>
                </article>
              ))}
            </section>

            <section className="problem-section constraints-section">
              <h2>ข้อกำหนด</h2>
              <ul>
                <li>รับข้อมูลเป็นจำนวนเต็ม 2 จำนวน คั่นด้วยช่องว่าง</li>
                <li>−10<sup>9</sup> ≤ A, B ≤ 10<sup>9</sup></li>
                <li>แสดงผลลัพธ์เป็นจำนวนเต็ม 1 บรรทัด</li>
              </ul>
            </section>

            <div className="problem-points"><span>คะแนนข้อนี้</span><strong>100 <small>คะแนน</small></strong></div>
          </div>
        </aside>

        <section className="coding-panel" aria-label="พื้นที่เขียนโปรแกรม">
          <div className="coding-toolbar">
            <div className="coding-heading"><span className="coding-heading-icon">⌘</span><strong>พื้นที่เขียนโค้ด</strong></div>
            <div className="coding-settings">
              <label className="setting-select"><span>ภาษา</span>
                <select value={language} onChange={(event) => changeLanguage(event.target.value as LanguageId)} aria-label="เลือกภาษาโปรแกรม">
                  {Object.entries(languageOptions).map(([id, option]) => <option value={id} key={id}>{option.label}</option>)}
                </select>
              </label>
              <span className="editor-theme"><span className="theme-dot" />Dark</span>
            </div>
            <span className="runner-status"><span className="runner-status-dot" />Docker runner · โหมดพัฒนาในเครื่อง</span>
          </div>

          <div className="editor-window">
            <div className="editor-topbar">
              <div className="editor-file"><span className="file-python">{languageOption.marker}</span><span>main.{languageOption.extension}</span><span className="file-unsaved" /></div>
              <span className="editor-topbar-hint">แก้ไขโค้ดได้ในช่องด้านล่าง</span>
            </div>
            <div className="editor-body">
              <div className="line-numbers" aria-hidden="true">{Array.from({ length: lineCount }, (_, index) => <span key={index}>{index + 1}</span>)}</div>
              <label className="visually-hidden" htmlFor="code-editor">โค้ดคำตอบ</label>
              <textarea
                id="code-editor"
                className="code-editor"
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                value={code}
                onChange={(event) => { setCode(event.target.value); setRunResult(null); setNotice(""); }}
              />
            </div>
            <div className="editor-statusbar"><span><span className="statusbar-dot" />{languageOption.label}</span><span>UTF-8 <i /> LF <i /> บรรทัด {lineCount}</span></div>
          </div>

          <div className="editor-actions">
            <div className="editor-actions-left">
              <button type="button" className="run-button" onClick={runExample} disabled={running}>▶ <span>{running ? "กำลังรัน..." : "รันตัวอย่าง"}</span></button>
              <button type="button" className="submit-button-exam" onClick={() => setNotice("หน้านี้ยังไม่เชื่อมระบบส่งคำตอบ จึงยังไม่ได้ส่งโค้ด")}>ส่งคำตอบ</button>
            </div>
            <button type="button" className="reset-button" onClick={resetCode} disabled={running}>คืนค่าเริ่มต้น</button>
          </div>
          {notice && <p className="exam-action-notice" role="status">{notice}</p>}

          <section className="test-results" aria-labelledby="test-results-title">
            <div className="test-results-heading">
              <div><span className="test-results-icon">{runResult?.status === "success" ? "✓" : "›"}</span><div><h2 id="test-results-title">ผลจาก Docker</h2><p>{runResult ? `รัน ${languageOption.label} เสร็จใน ${runResult.durationMs} ms` : "เลือก testcase แล้วกดรันเพื่อดู output จริง"}</p></div></div>
              <span className="test-results-badge">{runStatusText}</span>
            </div>
            <div className="test-tabs" role="tablist" aria-label="กรณีตัวอย่าง">
              {examples.map((example, index) => (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeExample === index}
                  className={activeExample === index ? "test-tab active" : "test-tab"}
                  key={example.name}
                  onClick={() => { setActiveExample(index); setRunResult(null); }}
                >
                  <span className="test-tab-index">{String(index + 1).padStart(2, "0")}</span>{example.name}
                </button>
              ))}
            </div>
            <div className="test-case-detail" role="tabpanel">
              <div className="test-value"><span>Input ที่ส่งให้โปรแกรม</span><code>{examples[activeExample].input}</code></div>
              <span className="test-arrow" aria-hidden="true">→</span>
              <div className="test-value"><span>Output จาก Docker</span><code className="test-output-code">{runResult ? runResult.stdout || "(ไม่มี stdout)" : "ยังไม่มีผลลัพธ์"}</code></div>
              <div className="test-value expected-value"><span>Output ที่คาดหวัง</span><code className="test-output-code">{examples[activeExample].output}</code></div>
              <span className={`test-run-status${runResult?.status === "success" ? " is-success" : ""}`}><span />{runStatusText}</span>
            </div>
            {runResult?.stderr && <pre className="test-stderr" aria-label="stderr จาก Docker">{runResult.stderr}</pre>}
            {runResult?.error && <p className="test-run-error" role="alert">{runResult.error}</p>}
          </section>
        </section>
      </div>
    </main>
  );
}

function TimerIcon() {
  return <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8.5" r="5.5" stroke="currentColor" strokeWidth="1.4" /><path d="M8 5.5v3l2 1.3M6 1.5h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
