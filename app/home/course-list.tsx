"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from "react";
import type { Course } from "./course-data";

type JoinResponse = {
  course?: Course;
  alreadyEnrolled?: boolean;
};

export default function CourseList({ initialCourses }: { initialCourses: Course[] }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (joinOpen && !dialog.open) {
      dialog.showModal();
      document.body.style.overflow = "hidden";
      dialog.querySelector<HTMLInputElement>("#join-code")?.focus();
      return () => {
        document.body.style.overflow = "";
      };
    }

    if (!joinOpen && dialog.open) {
      dialog.close();
    }
  }, [joinOpen]);

  function openJoinDialog() {
    setJoinCode("");
    setJoinError("");
    setJoinOpen(true);
  }

  function closeJoinDialog() {
    if (!joining) {
      setJoinOpen(false);
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = joinCode.trim().toUpperCase();

    if (!code) {
      setJoinError("กรุณากรอกรหัสเข้าร่วมวิชา");
      return;
    }

    setJoining(true);
    setJoinError("");

    try {
      const response = await fetch("/api/courses/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => null)) as JoinResponse | null;

      if (response.status === 401) {
        setJoinError("เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่");
        return;
      }

      if (response.status === 404) {
        setJoinError("ไม่พบรหัสวิชานี้ กรุณาตรวจสอบอีกครั้ง");
        return;
      }

      if (!response.ok || !data?.course) {
        setJoinError("เข้าร่วมวิชาไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }

      if (data.alreadyEnrolled) {
        setJoinError(`คุณอยู่ในวิชา ${data.course.courseCode} แล้ว`);
        return;
      }

      setJoinOpen(false);
      setJoinCode("");
      setNotice(`เข้าร่วมวิชา ${data.course.courseCode} ${data.course.title} สำเร็จ`);
      router.refresh();
    } catch {
      setJoinError("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาลองอีกครั้ง");
    } finally {
      setJoining(false);
    }
  }

  function handleDialogClick(event: MouseEvent<HTMLDialogElement>) {
    if (!joining && event.target === event.currentTarget) {
      setJoinOpen(false);
    }
  }

  return (
    <>
      <section className="classroom-hero" aria-labelledby="classroom-title">
        <div className="classroom-hero-copy">
          <p className="exam-eyebrow"><span aria-hidden="true" />ห้องเรียนของฉัน</p>
          <h1 id="classroom-title">วิชาของฉัน</h1>
          <p className="exam-subtitle">รายวิชาที่คุณลงทะเบียนไว้ — เห็นเฉพาะวิชาที่ตัวเองเรียน</p>
        </div>
        <div className="classroom-hero-actions">
          <span className="classroom-count">{initialCourses.length} วิชา</span>
          <button type="button" className="join-course-button" onClick={openJoinDialog}>
            <PlusIcon />
            เข้าร่วมวิชา
          </button>
        </div>
      </section>

      {notice && <p className="classroom-notice" role="status">{notice}</p>}

      {initialCourses.length > 0 ? (
        <div className="course-grid">
          {initialCourses.map((course) => (
            <Link
              key={course.sectionId}
              href={`/home/courses/${course.sectionId}`}
              className={`course-card course-card-${course.accent}`}
            >
              <div className="course-card-top">
                <span className="course-code">{course.courseCode}</span>
                <span className="course-section">{course.sectionCode}</span>
                <h2>{course.title}</h2>
              </div>
              <div className="course-card-body">
                <p className="course-teacher">
                  <TeacherIcon />
                  {course.teacher}
                </p>
                <p className="course-term">ปีการศึกษา {course.academicYear} · ภาคเรียนที่ {course.semester}</p>
                <div className="course-card-footer">
                  <span className={course.exams.length > 0 ? "course-exam-state has-exams" : "course-exam-state"}>
                    <span className="course-exam-dot" aria-hidden="true" />
                    {course.exams.length > 0 ? `${course.exams.length} การสอบ` : "ยังไม่มีการสอบ"}
                  </span>
                  <span className="course-enter">
                    เข้าสู่วิชา
                    <ArrowIcon />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="exam-empty course-empty">
          <span className="course-empty-icon" aria-hidden="true">+</span>
          <p>ยังไม่มีวิชาที่ลงทะเบียน</p>
          <small>ใช้รหัสจากอาจารย์ผู้สอนเพื่อเข้าร่วมวิชาแรกของคุณ</small>
          <button type="button" onClick={openJoinDialog}>เข้าร่วมวิชา</button>
        </div>
      )}

      <dialog
        ref={dialogRef}
        className="join-dialog"
        aria-labelledby="join-title"
        aria-describedby="join-description"
        onClose={() => setJoinOpen(false)}
        onCancel={(event) => {
          if (joining) {
            event.preventDefault();
          }
        }}
        onClick={handleDialogClick}
      >
        <button
          type="button"
          className="join-close"
          onClick={closeJoinDialog}
          aria-label="ปิดหน้าต่างเข้าร่วมวิชา"
          disabled={joining}
        >
          <CloseIcon />
        </button>

        <p className="join-kicker">เข้าร่วมชั้นเรียน</p>
        <h2 id="join-title">เข้าร่วมวิชา</h2>
        <p id="join-description" className="join-description">
          กรอกรหัสที่ได้รับจากอาจารย์ผู้สอน เพื่อเข้าสู่วิชาและดูการสอบของวิชานั้น
        </p>

        <form className="join-form" onSubmit={handleJoin}>
          <label className="join-label" htmlFor="join-code">รหัสเข้าร่วมวิชา</label>
          <input
            id="join-code"
            className="join-input"
            value={joinCode}
            onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
            placeholder="เช่น P301S1"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            aria-invalid={joinError ? true : undefined}
            aria-describedby={joinError ? "join-code-hint join-code-error" : "join-code-hint"}
          />
          <p id="join-code-hint" className="join-hint">รหัสจะถูกตรวจสอบกับรายวิชาที่อาจารย์เปิดรับ</p>
          {joinError && <p id="join-code-error" className="join-error" role="alert">{joinError}</p>}

          <div className="join-actions">
            <button type="submit" className="join-submit" disabled={joining}>
              {joining ? "กำลังตรวจสอบ..." : "เข้าร่วมวิชา"}
            </button>
            <button type="button" className="join-cancel" onClick={closeJoinDialog} disabled={joining}>
              ยกเลิก
            </button>
          </div>
        </form>

        {process.env.NODE_ENV !== "production" && (
          <p className="join-demo">
            รหัสทดลองสำหรับ development: <code>P301S1</code>
          </p>
        )}
      </dialog>
    </>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function TeacherIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="5.2" r="2.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M3.5 13c.4-2.3 2.1-3.6 4.5-3.6s4.1 1.3 4.5 3.6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="m4 4 8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
