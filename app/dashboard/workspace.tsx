"use client";

import { useState } from "react";
import { saveBoard } from "./actions";
import { statuses, type Change, type Snapshot } from "./model";
import { CourseEditor, ExamEditor, ProblemEditor } from "./editors";
import Roster from "./roster";
import Report from "./report";

const MENU_LABELS = {
  home: "วิชาของฉัน",
  problems: "คลังโจทย์",
  exams: "รอบสอบ",
  results: "ผลการสอบ",
} as const;

type MenuKey = keyof typeof MENU_LABELS;
type ViewMode = MenuKey | "problem" | "exam" | "course";

type PageState = {
  view: ViewMode;
  id?: number;
  tab: string;
};

type WorkspaceProps = {
  initial: Snapshot;
  teacher: string;
};

const COURSE_CARD_COLORS = ["orange", "blue", "teal"] as const;

function formatThaiDateTime(localDateTime: string): string {
  return new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Bangkok",
  }).format(new Date(`${localDateTime}:00+07:00`));
}

function getActiveMenu(view: ViewMode): MenuKey {
  if (view === "course") {
    return "home";
  }
  if (view === "problem") {
    return "problems";
  }
  if (view === "exam") {
    return "exams";
  }
  return view;
}

function getPageTitle(
  view: ViewMode,
  selectedCourseName: string | undefined,
  editingId: number | undefined,
): string {
  switch (view) {
    case "course":
      return "สร้างวิชาเรียน";
    case "exams":
      return selectedCourseName ?? "รอบสอบที่ยังไม่ระบุวิชา";
    case "problem":
      return editingId ? "รายละเอียดโจทย์" : "สร้างโจทย์";
    case "exam":
      return editingId ? "จัดการรอบสอบ" : "สร้างรอบสอบ";
    default:
      return MENU_LABELS[view];
  }
}

function getSaveSuccessMessage(change: Change): string {
  if (change.kind === "member") {
    return change.remove ? "นำออกจากวิชาแล้ว" : "เพิ่มนักเรียนแล้ว";
  }
  if (change.kind === "delete") {
    return "ลบโจทย์แล้ว";
  }
  return "บันทึกแล้ว";
}

export default function Workspace({ initial, teacher }: WorkspaceProps) {
  const [board, setBoard] = useState<Snapshot>(initial);
  const [page, setPage] = useState<PageState>({
    view: "home",
    tab: "details",
  });
  const [selectedCourseId, setSelectedCourseId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState("");

  const { view, id: editingId, tab } = page;
  const activeMenu = getActiveMenu(view);
  const isHomeView = view === "home";

  const selectedCourse = board.courses.find(
    (course) => course.course_id === selectedCourseId,
  );
  const unassignedExams = board.exams.filter((exam) => !exam.course_id);
  const courseExams = board.exams.filter(
    (exam) => exam.course_id === selectedCourseId,
  );

  function navigateTo(nextView: ViewMode, nextId?: number, nextTab = "details") {
    if (nextView === "home" || nextView === "course") {
      setSelectedCourseId(null);
    }
    setPage({ view: nextView, id: nextId, tab: nextTab });
    setSearchQuery("");
    setStatusFilter("");
    setNoticeMessage("");
    window.scrollTo(0, 0);
  }

  async function handleSaveChange(change: Change) {
    if (isSaving) {
      return;
    }

    setIsSaving(true);
    try {
      const result = await saveBoard(board.revision, change);

      if (!result.board) {
        setNoticeMessage(result.error ?? "บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
        return;
      }

      const updatedBoard = result.board;
      setBoard(updatedBoard);

      if (change.kind === "course") {
        const createdCourse = updatedBoard.courses.find(
          (course) =>
            !board.courses.some(
              (oldCourse) => oldCourse.course_id === course.course_id,
            ),
        );
        setSelectedCourseId(createdCourse?.course_id ?? null);
        navigateTo(createdCourse ? "exams" : "home");
      } else if (change.kind === "exam") {
        setSelectedCourseId(change.data.course_id);
        navigateTo("exams");
      } else if (change.kind === "member") {
        navigateTo("exams");
      } else {
        navigateTo("problems");
      }

      setNoticeMessage(getSaveSuccessMessage(change));
    } catch {
      setNoticeMessage("บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleCopyJoinCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setNoticeMessage("คัดลอกรหัสแล้ว");
    } catch {
      setNoticeMessage("กรุณาเลือกรหัสและคัดลอกด้วยตนเอง");
    }
  }

  function matchesSearch(text: string): boolean {
    const keyword = searchQuery.trim().toLowerCase();
    return text.toLowerCase().includes(keyword);
  }

  const filteredProblems = board.problems.filter((problem) =>
    matchesSearch(`${problem.title} ${problem.problem_code} ${problem.category}`),
  );

  const filteredExams = courseExams
    .filter((exam) => {
      const matchesText = matchesSearch(`${exam.title} ${exam.room_code}`);
      const matchesStatus = !statusFilter || exam.status === statusFilter;
      return matchesText && matchesStatus;
    })
    .sort((first, second) => second.opens_at.localeCompare(first.opens_at));

  const pageTitle = getPageTitle(view, selectedCourse?.course_name, editingId);
  const courseSubtitle = selectedCourse
    ? `${selectedCourse.course_code} · ภาคเรียน ${selectedCourse.semester}`
    : "";

  const editingProblem = board.problems.find(
    (problem) => problem.problem_id === editingId,
  );

  const pageDescriptions: Record<ViewMode, string | undefined> = {
    course: "เมื่อบันทึกแล้ว คุณจะได้รับรหัสสำหรับให้นิสิตเข้าร่วมวิชา",
    home: "เลือกวิชาที่สอนเพื่อสร้างและจัดการรอบสอบ",
    exams: courseSubtitle || "เปิดจัดการรอบสอบเพื่อเลือกวิชาที่สอน",
    problems: "จัดการโจทย์ เฉลย และชุดทดสอบสำหรับนำไปใช้ในรอบสอบ",
    results: selectedCourse
      ? `${selectedCourse.course_name} · ${courseSubtitle}`
      : "ดูผลตรวจรายครั้งและส่งออกคะแนนตามรอบสอบ",
    exam: selectedCourse
      ? `${selectedCourse.course_name} · ${courseSubtitle}`
      : "รอบสอบที่ยังไม่ระบุวิชา",
    problem: editingProblem?.title,
  };

  // ถ้ากำลังดูผลสอบจากในรายวิชา ให้กรองเฉพาะรอบสอบและการส่งของวิชานั้น
  const reportBoard = selectedCourse
    ? {
        ...board,
        exams: courseExams,
        attempts: board.attempts.filter((attempt) =>
          courseExams.some((exam) => exam.exam_id === attempt.exam_id),
        ),
      }
    : board;

  const visibleMenuKeys = (Object.keys(MENU_LABELS) as MenuKey[]).filter(
    (menuKey) => {
      if (menuKey !== "exams") {
        return true;
      }
      return Boolean(selectedCourse) || view === "exam" || view === "exams";
    },
  );

  const showHeroAction =
    isHomeView || (view === "exams" && Boolean(selectedCourse)) || view === "problems";

  let heroCountLabel = `${board.problems.length} ข้อ`;
  let heroActionLabel = "สร้างโจทย์";
  let heroTargetView: ViewMode = "problem";

  if (isHomeView) {
    heroCountLabel = `${board.courses.length} วิชา`;
    heroActionLabel = "สร้างวิชาเรียน";
    heroTargetView = "course";
  } else if (view === "exams") {
    heroCountLabel = `${courseExams.length} รอบ`;
    heroActionLabel = "สร้างรอบสอบ";
    heroTargetView = "exam";
  }

  const editorProps = {
    board,
    id: editingId,
    tab,
    save: handleSaveChange,
    cancel: () => navigateTo(activeMenu),
  };

  return (
    <div className="teach" aria-busy={isSaving}>
      {view !== "course" && (
        <nav className="teach-nav" aria-label="เมนูอาจารย์">
          {visibleMenuKeys.map((menuKey) => {
            const buttonLabel =
              menuKey === "exams" && selectedCourse
                ? `รอบสอบ ${selectedCourse.course_code}`
                : MENU_LABELS[menuKey];

            return (
              <button
                key={menuKey}
                disabled={isSaving}
                aria-current={menuKey === activeMenu ? "page" : undefined}
                onClick={() => navigateTo(menuKey)}
              >
                {buttonLabel}
              </button>
            );
          })}
        </nav>
      )}

      <header className="classroom-hero">
        <div className="classroom-hero-copy">
          <p className="exam-eyebrow">
            <span aria-hidden="true" />
            พื้นที่อาจารย์
          </p>
          <h1>{pageTitle}</h1>
          {pageDescriptions[view] && (
            <p className="exam-subtitle">{pageDescriptions[view]}</p>
          )}
        </div>

        {showHeroAction && (
          <div className="classroom-hero-actions">
            <span className="classroom-count">{heroCountLabel}</span>
            <button
              className="join-course-button"
              onClick={() => navigateTo(heroTargetView)}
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
              {heroActionLabel}
            </button>
          </div>
        )}
      </header>

      {selectedCourse && view === "exams" && (
        <div className="bar filters">
          <strong>
            รหัสเข้าร่วมวิชา{" "}
            <code>{board.joinCodes[selectedCourse.course_id]}</code>
          </strong>
          <button
            className="teach-secondary"
            onClick={() =>
              handleCopyJoinCode(board.joinCodes[selectedCourse.course_id])
            }
          >
            คัดลอกรหัส
          </button>
        </div>
      )}

      {selectedCourse && view === "exams" && (
        <Roster
          key={selectedCourse.course_id}
          course={selectedCourse.course_id}
          members={board.members.filter(
            (member) => member.course_id === selectedCourse.course_id,
          )}
          save={handleSaveChange}
          busy={isSaving}
        />
      )}

      {(isSaving || noticeMessage) && (
        <p className="classroom-notice" role="status">
          {isSaving ? "กำลังบันทึก…" : noticeMessage}
        </p>
      )}

      {isHomeView && (
        <>
          {board.courses.length === 0 && (
            <div className="exam-empty course-empty">
              <span className="course-empty-icon" aria-hidden="true">
                +
              </span>
              <p>ยังไม่มีวิชาที่สอน</p>
              <small>สร้างวิชาแรก แล้วเพิ่มรอบสอบของวิชานั้นได้ทันที</small>
            </div>
          )}

          <div className="course-grid">
            {board.courses.map((course, index) => {
              const examCount = board.exams.filter(
                (exam) => exam.course_id === course.course_id,
              ).length;
              const cardColor =
                COURSE_CARD_COLORS[index % COURSE_CARD_COLORS.length];

              return (
                <article
                  key={course.course_id}
                  className={`course-card course-card-${cardColor}`}
                >
                  <div className="course-card-top">
                    <span className="course-code">{course.course_code}</span>
                    <span className="course-section">{course.semester}</span>
                    <h2>{course.course_name}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">{teacher}</p>
                    <p className="course-term">
                      รหัสเข้าร่วม {board.joinCodes[course.course_id]}
                    </p>
                    <div className="course-card-footer">
                      <span
                        className={
                          examCount > 0
                            ? "course-exam-state has-exams"
                            : "course-exam-state"
                        }
                      >
                        <span className="course-exam-dot" />
                        {examCount > 0
                          ? `${examCount} รอบสอบ`
                          : "ยังไม่มีรอบสอบ"}
                      </span>
                      <button
                        className="teach-open course-enter"
                        onClick={() => {
                          setSelectedCourseId(course.course_id);
                          navigateTo("exams");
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

          {unassignedExams.length > 0 && (
            <button
              className="teach-report"
              onClick={() => {
                setSelectedCourseId(null);
                navigateTo("exams");
              }}
            >
              รอบสอบที่ยังไม่ระบุวิชา ({unassignedExams.length}) →
            </button>
          )}
        </>
      )}

      <fieldset
        className="teach-panel"
        disabled={isSaving}
        onChange={() => setNoticeMessage("")}
      >
        {view === "course" && (
          <CourseEditor
            save={handleSaveChange}
            cancel={() => navigateTo("home")}
          />
        )}

        {view === "problem" && <ProblemEditor {...editorProps} />}

        {view === "exam" && (
          <ExamEditor {...editorProps} courseId={selectedCourseId} />
        )}

        {view === "results" && <Report board={reportBoard} selected={editingId} />}

        {view === "exams" && (
          <>
            {courseExams.length > 0 && (
              <div className="bar filters">
                <input
                  type="search"
                  aria-label="ค้นหารอบสอบ"
                  placeholder="ค้นหาชื่อรอบสอบหรือรหัสห้อง"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
                <select
                  aria-label="สถานะสอบ"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="">ทุกสถานะ</option>
                  {Object.entries(statuses).map(([statusKey, statusLabel]) => (
                    <option key={statusKey} value={statusKey}>
                      {statusLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {filteredExams.length === 0 && (
              <p className="empty">
                {courseExams.length > 0
                  ? "ไม่พบรอบสอบที่ค้นหา"
                  : "ยังไม่มีรอบสอบ กดสร้างรอบสอบเพื่อเริ่มจัดชุดข้อสอบ"}
              </p>
            )}

            <div className="course-grid">
              {filteredExams.map((exam) => (
                <article
                  key={exam.exam_id}
                  className="course-card course-card-orange"
                >
                  <div className="course-card-top">
                    <span className="course-code">
                      {exam.room_code || "รอบสอบ"}
                    </span>
                    <span className="course-section">
                      {statuses[exam.status]}
                      {exam.status === "OPEN" && !exam.is_approved
                        ? " · รออนุมัติ"
                        : ""}
                    </span>
                    <h2>{exam.title}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">
                      {formatThaiDateTime(exam.opens_at)} –{" "}
                      {formatThaiDateTime(exam.closes_at)}
                    </p>
                    <p className="course-term">
                      {exam.items.length} ข้อ ·{" "}
                      {exam.is_public
                        ? "เปิดทั่วไป"
                        : `${exam.emails.length} คน`}
                    </p>
                    <div className="course-card-footer">
                      <button
                        onClick={() => navigateTo("exam", exam.exam_id, "items")}
                      >
                        ชุดข้อสอบ
                      </button>
                      <button
                        onClick={() =>
                          navigateTo("exam", exam.exam_id, "people")
                        }
                      >
                        รายชื่อ
                      </button>
                      <button
                        onClick={() => navigateTo("results", exam.exam_id)}
                      >
                        ผลสอบ
                      </button>
                      <button
                        className="course-enter"
                        onClick={() => navigateTo("exam", exam.exam_id)}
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
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
              <span>{filteredProblems.length} รายการ</span>
            </div>

            {filteredProblems.length === 0 && (
              <p className="empty">
                {board.problems.length > 0
                  ? "ไม่พบโจทย์ที่ค้นหา"
                  : "ยังไม่มีโจทย์ในคลัง กดสร้างโจทย์เพื่อเริ่มต้น"}
              </p>
            )}

            <div className="course-grid">
              {filteredProblems.map((problem) => (
                <article
                  key={problem.problem_id}
                  className="course-card course-card-blue"
                >
                  <div className="course-card-top">
                    <span className="course-code">{problem.problem_code}</span>
                    <span className="course-section">
                      {problem.max_score} คะแนน
                    </span>
                    <h2>{problem.title}</h2>
                  </div>
                  <div className="course-card-body">
                    <p className="course-teacher">
                      {problem.category || "ไม่ระบุหมวดหมู่"}
                    </p>
                    <p className="course-term">
                      {problem.time_limit_sec} วินาที · {problem.memory_limit_mb}{" "}
                      MB
                    </p>
                    <div className="course-card-footer">
                      <button
                        onClick={() =>
                          navigateTo("problem", problem.problem_id, "cases")
                        }
                      >
                        {problem.cases.length} ชุดทดสอบ
                      </button>
                      <button
                        className="danger"
                        onClick={() => {
                          const confirmed = confirm(
                            `ลบโจทย์ ${problem.title} และชุดทดสอบทั้งหมด?`,
                          );
                          if (confirmed) {
                            handleSaveChange({
                              kind: "delete",
                              id: problem.problem_id,
                            });
                          }
                        }}
                      >
                        ลบ
                      </button>
                      <button
                        className="course-enter"
                        onClick={() => navigateTo("problem", problem.problem_id)}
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
