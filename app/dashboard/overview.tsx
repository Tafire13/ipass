"use client";

import { useState } from "react";
import type { Course } from "../home/course-data";

export default function Overview({ courses }: { courses: Course[] }) {
  const [section, setSection] = useState("");
  const selected = courses.filter(course => !section || course.sectionId === section);
  const sessions = selected.flatMap(course => course.exams).sort((a, b) => a.dateValue - b.dateValue);

  return (
    <div className="teacher-grid">
      <section className="teacher-card">
        <h2>รายวิชา</h2>
        <button type="button" aria-pressed={!section} onClick={() => setSection("")}>
          <strong>ทุกกลุ่มเรียน</strong><span>{courses.length}</span>
        </button>
        {courses.map(course => (
          <button type="button" key={course.sectionId} aria-pressed={section === course.sectionId}
            onClick={() => setSection(course.sectionId)}>
            <span><strong>{course.courseCode} · {course.sectionCode}</strong>{course.title}</span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </section>
      <section className="teacher-card" aria-live="polite">
        <h2>การสอบและแบบฝึกหัด <small>{sessions.length} รายการ</small></h2>
        {sessions.length === 0 && <p>กลุ่มเรียนนี้ยังไม่มีกำหนดสอบหรือแบบฝึกหัด</p>}
        {sessions.map(exam => (
          <details key={exam.id}>
            <summary>
              <span className="teacher-when">{exam.date}<small>{exam.time} น.</small></span>
              <span><strong>{exam.title}</strong><small>{exam.code} · {exam.duration}</small></span>
              <span className="teacher-kind" data-kind={exam.kind}>{exam.kind === "exam" ? "สอบ" : "ฝึกฝน"}</span>
            </summary>
            <p>{exam.description}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
