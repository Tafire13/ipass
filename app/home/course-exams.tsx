"use client";

import { useState } from "react";
import type { CourseExam } from "./course-data";

export default function CourseExams({ exams }: { exams: CourseExam[] }) {
  const [notice, setNotice] = useState("");

  function openExam(exam: CourseExam) {
    setNotice(
      exam.kind === "practice"
        ? `“${exam.title}” เป็นแบบฝึกหัด — ระบบทำข้อสอบจริงจะเปิดใช้งานในขั้นถัดไป`
        : `“${exam.title}” — ระบบเข้าสอบจริงจะเปิดใช้งานในขั้นถัดไป`,
    );
  }

  return (
    <>
      {notice && <p className="exam-notice" role="status">{notice}</p>}

      <div className="exam-grid">
        {exams.map((exam, index) => (
          <article key={exam.id} className={`exam-card exam-card-${exam.kind}`}>
            <span className="exam-card-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>

            <div className="exam-card-top">
              <span className={`exam-tag exam-tag-${exam.kind}`}>{exam.tag}</span>
              <span className="exam-code">{exam.code}</span>
            </div>

            <h2>{exam.title}</h2>
            <p>{exam.description}</p>

            <div className="exam-meta">
              <span>
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <rect x="2.5" y="3.5" width="11" height="10" rx="1.8" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
                {exam.date}
              </span>
              <span>
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <circle cx="8" cy="8" r="5.75" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M8 4.75V8l2.25 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {exam.time}
              </span>
              <span>
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="M4.5 2.5h7M4.5 13.5h7M5 2.5v2.2c0 1.4 3 1.8 3 3.3 0-1.5 3-1.9 3-3.3V2.5M5 13.5v-2.2c0-1.4 3-1.8 3-3.3 0 1.5 3 1.9 3 3.3v2.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {exam.duration}
              </span>
            </div>

            <button type="button" className={`exam-action exam-action-${exam.kind}`} onClick={() => openExam(exam)}>
              {exam.action}
              <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </article>
        ))}
      </div>
    </>
  );
}
