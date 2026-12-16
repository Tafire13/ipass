"use client";

import { useState } from "react";
import { saveBoard } from "./actions";
import { statuses, type Snapshot, type Change } from "./model";
import { ProblemEditor, ExamEditor, CourseEditor } from "./editors";
import Roster from "./roster";
import Report from "./report";

const menu = {
  home: "วิชาของฉัน",
  problems: "คลังโจทย์",
  exams: "รอบสอบ",
  results: "ผลการสอบ",
};
type View = keyof typeof menu | "problem" | "exam" | "course";
function format(date: string) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date(date + ":00+07:00"));
}

export default function Workspace({
  initial,
  teacher,
}: {
  initial: Snapshot;
  teacher: string;
}) {
  const [board, setBoard] = useState(initial);
  const [page, setPage] = useState<{ view: View; id?: number; tab: string }>({
    view: "home",
    tab: "details",
  });
  const [courseId, selectCourse] = useState<number | null>(null);
  const course = board.courses.find((c) => c.course_id === courseId);
  const unassigned = board.exams.filter((e) => !e.course_id);
  const courseExams = board.exams.filter((e) => e.course_id === courseId);
  const [term, search] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, message] = useState("");
  const [filter, setFilter] = useState("");
  const { view, id, tab } = page;
  const active =
    view === "course"
      ? "home"
      : view === "problem"
        ? "problems"
        : view === "exam"
          ? "exams"
          : view;
  function go(view: View, id?: number, tab = "details") {
    if (view === "home" || view === "course") selectCourse(null);
    setPage({ view, id, tab });
    search("");
    setFilter("");
    message("");
    window.scrollTo(0, 0);
  }
  async function save(change: Change) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await saveBoard(board.revision, change);
      if (result.board) {
        setBoard(result.board);
        if (change.kind === "course") {
          const created = result.board.courses.find(
            (c) => !board.courses.some((old) => old.course_id === c.course_id),
          );
          selectCourse(created?.course_id ?? null);
          go(created ? "exams" : "home");
        } else if (change.kind === "exam") {
          selectCourse(change.data.course_id);
          go("exams");
        } else go("problems");
        message(
          change.kind === "member"
            ? change.remove
              ? "นำออกจากวิชาแล้ว"
              : "เพิ่มนักเรียนแล้ว"
            : change.kind === "delete"
              ? "ลบโจทย์แล้ว"
              : "บันทึกแล้ว",
        );
      } else message(result.error);
    } catch {
      message("บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }
  const matches = (s: string) =>
    s.toLowerCase().includes(term.trim().toLowerCase());
  const problems = board.problems.filter((p) =>
    matches([p.title, p.problem_code, p.category].join(" ")),
  );
  const exams = courseExams
    .filter(
      (e) =>
        matches(e.title + " " + e.room_code) &&
        (!filter || e.status === filter),
    )
    .sort((a, b) => b.opens_at.localeCompare(a.opens_at));
  const title =
    view === "course"
      ? "สร้างวิชาเรียน"
      : view === "exams"
        ? (course?.course_name ?? "รอบสอบที่ยังไม่ระบุวิชา")
        : view === "problem"
          ? id
            ? "รายละเอียดโจทย์"
            : "สร้างโจทย์"
          : view === "exam"
            ? id
              ? "จัดการรอบสอบ"
              : "สร้างรอบสอบ"
            : menu[view];
  const props = { board, id, tab, save, cancel: () => go(active) };
  const isHome = view === "home";
  const courseLabel = course
    ? [course.course_code, "ภาคเรียน " + course.semester].join(" · ")
    : "";
  const descriptions = {
    course: "เมื่อบันทึกแล้ว คุณจะได้รับรหัสสำหรับให้นิสิตเข้าร่วมวิชา",
    home: "เลือกวิชาที่สอนเพื่อสร้างและจัดการรอบสอบ",
    exams: courseLabel || "เปิดจัดการรอบสอบเพื่อเลือกวิชาที่สอน",
    problems: "จัดการโจทย์ เฉลย และชุดทดสอบสำหรับนำไปใช้ในรอบสอบ",
    results: course
      ? course.course_name + " · " + courseLabel
      : "ดูผลตรวจรายครั้งและส่งออกคะแนนตามรอบสอบ",
    exam: course
      ? course.course_name + " · " + courseLabel
      : "รอบสอบที่ยังไม่ระบุวิชา",
    problem: board.problems.find((p) => p.problem_id === id)?.title,
  };
  const scopedReport = course
    ? {
        ...board,
        exams: courseExams,
        attempts: board.attempts.filter((row) =>
          courseExams.some((e) => e.exam_id === row.exam_id),
        ),
      }
    : board;
  return (
    <div className="teach" aria-busy={busy}>
      {view !== "course" && (
        <nav className="teach-nav" aria-label="เมนูอาจารย์">
          {(Object.keys(menu) as (keyof typeof menu)[])
            .filter(
              (key) =>
                key !== "exams" ||
                !!course ||
                view === "exam" ||
                view === "exams",
            )
            .map((key) => (
              <button
                key={key}
                disabled={busy}
                aria-current={key === active ? "page" : undefined}
                onClick={() => go(key)}
              >
                {key === "exams" && course
                  ? "รอบสอบ " + course.course_code
                  : menu[key]}
              </button>
            ))}
        </nav>
      )}
      <header className="classroom-hero">
        <div className="classroom-hero-copy">
          <p className="exam-eyebrow">
            <span aria-hidden="true" />
            พื้นที่อาจารย์
          </p>
          <h1>{title}</h1>
          {descriptions[view] && (
            <p className="exam-subtitle">{descriptions[view]}</p>
          )}
        </div>
        {(isHome || (view === "exams" && course) || view === "problems") && (
          <div className="classroom-hero-actions">
            <span className="classroom-count">
              {isHome
                ? board.courses.length + " วิชา"
                : view === "exams"
                  ? courseExams.length + " รอบ"
                  : board.problems.length + " ข้อ"}
            </span>
            <button
              className="join-course-button"
              onClick={() =>
                go(isHome ? "course" : view === "problems" ? "problem" : "exam")
              }
            >
              <svg
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M1 8h14M8 1v14" />
              </svg>
              {isHome
                ? "สร้างวิชาเรียน"
                : view === "problems"
                  ? "สร้างโจทย์"
                  : "สร้างรอบสอบ"}
            </button>
          </div>
        )}
      </header>
      {course && view === "exams" && (
        <div className="bar filters">
          <strong>
            รหัสเข้าร่วมวิชา <code>{board.joinCodes[course.course_id]}</code>
          </strong>
          <button
            className="teach-secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  board.joinCodes[course.course_id],
                );
                message("คัดลอกรหัสแล้ว");
              } catch {
                message("กรุณาเลือกรหัสและคัดลอกด้วยตนเอง");
              }
            }}
          >
            คัดลอกรหัส
          </button>
        </div>
      )}
      {course && view === "exams" && (
        <Roster
          key={course.course_id}
          course={course.course_id}
          members={board.members.filter(
            (m) => m.course_id === course.course_id,
          )}
          save={save}
          busy={busy}
        />
      )}
      {(busy || notice) && (
        <p className="classroom-notice" role="status">
          {busy ? "กำลังบันทึก…" : notice}
        </p>
      )}
      {isHome && (
        <>
          {!board.courses.length && (
            <div className="exam-empty course-empty">
              <span className="course-empty-icon" aria-hidden="true">
                +
              </span>
              <p>ยังไม่มีวิชาที่สอน</p>
              <small>สร้างวิชาแรก แล้วเพิ่มรอบสอบของวิชานั้นได้ทันที</small>
            </div>
          )}
          <div className="course-grid">
            {board.courses.map((c, i) => {
              const count = board.exams.filter(
                (e) => e.course_id === c.course_id,
              ).length;
              return (
                <article
                  key={c.course_id}
                  className={
                    "course-card course-card-" +
                    ["orange", "blue", "teal"][i % 3]
                  }
                >
                  <div className="course-card-top">
                    <span className="course-code">{c.course_code}</span>
                    <span className="course-section">{c.semester}</span>
                    <h2>{c.course_name}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">{teacher}</p>
                    <p className="course-term">
                      รหัสเข้าร่วม {board.joinCodes[c.course_id]}
                    </p>
                    <div className="course-card-footer">
                      <span
                        className={
                          "course-exam-state" + (count ? " has-exams" : "")
                        }
                      >
                        <span className="course-exam-dot" />
                        {count ? count + " รอบสอบ" : "ยังไม่มีรอบสอบ"}
                      </span>
                      <button
                        className="teach-open course-enter"
                        onClick={() => {
                          selectCourse(c.course_id);
                          go("exams");
                        }}
                      >
                        เข้าสู่วิชา →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {!!unassigned.length && (
            <button
              className="teach-report"
              onClick={() => {
                selectCourse(null);
                go("exams");
              }}
            >
              รอบสอบที่ยังไม่ระบุวิชา ({unassigned.length}) →
            </button>
          )}
        </>
      )}
      <fieldset
        className="teach-panel"
        disabled={busy}
        onChange={() => message("")}
      >
        {view === "course" && (
          <CourseEditor save={save} cancel={() => go("home")} />
        )}
        {view === "problem" && <ProblemEditor {...props} />}
        {view === "exam" && <ExamEditor {...props} courseId={courseId} />}
        {view === "results" && <Report board={scopedReport} selected={id} />}
        {view === "exams" && (
          <>
            {courseExams.length > 0 && (
              <div className="bar filters">
                <input
                  type="search"
                  aria-label="ค้นหารอบสอบ"
                  placeholder="ค้นหาชื่อรอบสอบหรือรหัสห้อง"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="สถานะสอบ"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">ทุกสถานะ</option>
                  {Object.entries(statuses).map(([v, t]) => (
                    <option key={v} value={v}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {!exams.length && (
              <p className="empty">
                {courseExams.length
                  ? "ไม่พบรอบสอบที่ค้นหา"
                  : "ยังไม่มีรอบสอบ กดสร้างรอบสอบเพื่อเริ่มจัดชุดข้อสอบ"}
              </p>
            )}
            <div className="course-grid">
              {exams.map((e) => (
                <article
                  key={e.exam_id}
                  className="course-card course-card-orange"
                >
                  <div className="course-card-top">
                    <span className="course-code">
                      {e.room_code || "รอบสอบ"}
                    </span>
                    <span className="course-section">
                      {statuses[e.status]}
                      {e.status === "OPEN" && !e.is_approved ? " · รออนุมัติ" : ""}
                    </span>
                    <h2>{e.title}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">
                      {format(e.opens_at)} – {format(e.closes_at)}
                    </p>
                    <p className="course-term">
                      {e.items.length} ข้อ ·{" "}
                      {e.is_public ? "เปิดทั่วไป" : e.emails.length + " คน"}
                    </p>
                    <div className="course-card-footer">
                      <button onClick={() => go("exam", e.exam_id, "items")}>
                        ชุดข้อสอบ
                      </button>
                      <button onClick={() => go("exam", e.exam_id, "people")}>
                        รายชื่อ
                      </button>
                      <button onClick={() => go("results", e.exam_id)}>
                        ผลสอบ
                      </button>
                      <button
                        className="course-enter"
                        onClick={() => go("exam", e.exam_id)}
                      >
                        จัดการ →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        {view === "problems" && (
          <>
            <div className="bar filters">
              <input
                type="search"
                aria-label="ค้นหาโจทย์"
                placeholder="ค้นหารหัส ชื่อโจทย์ หรือหมวดหมู่"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
              <span>{problems.length} รายการ</span>
            </div>
            {!problems.length && (
              <p className="empty">
                {board.problems.length
                  ? "ไม่พบโจทย์ที่ค้นหา"
                  : "ยังไม่มีโจทย์ในคลัง กดสร้างโจทย์เพื่อเริ่มต้น"}
              </p>
            )}
            <div className="course-grid">
              {problems.map((p) => (
                <article
                  key={p.problem_id}
                  className="course-card course-card-blue"
                >
                  <div className="course-card-top">
                    <span className="course-code">{p.problem_code}</span>
                    <span className="course-section">{p.max_score} คะแนน</span>
                    <h2>{p.title}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">
                      {p.category || "ไม่ระบุหมวดหมู่"}
                    </p>
                    <p className="course-term">
                      {p.time_limit_sec} วินาที · {p.memory_limit_mb} MB
                    </p>
                    <div className="course-card-footer">
                      <button
                        onClick={() => go("problem", p.problem_id, "cases")}
                      >
                        {p.cases.length} ชุดทดสอบ
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          if (
                            confirm("ลบโจทย์ " + p.title + " และชุดทดสอบทั้งหมด?")
                          )
                            void save({ kind: "delete", id: p.problem_id });
                        }}
                      >
                        ลบ
                      </button>
                      <button
                        className="course-enter"
                        onClick={() => go("problem", p.problem_id)}
                      >
                        รายละเอียด →
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </fieldset>
    </div>
  );
}
