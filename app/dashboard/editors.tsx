import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { languageName } from "../../lib/language-name";
import { MAX_MEMORY_MB } from "../../lib/runner-limits";
import {
  fixedProblem,
  locked,
  policies,
  statuses,
  type Board,
  type Change,
  type Exam,
  type Problem,
  type TeachingCourse,
} from "./model";

type EditorProps = {
  board: Board;
  id?: number;
  tab: string;
  save: (change: Change) => void;
  cancel: () => void;
};

type FormFieldProps = {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
  max?: number;
  step?: string;
  min?: number;
  hint?: string;
};

function FormField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  max,
  step,
  min,
  hint,
}: FormFieldProps) {
  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) {
    onChange(event.target.value);
  }

  const isTextarea = type === "area" || type === "code";

  return (
    <label>
      {label}
      {required ? " *" : ""}
      {isTextarea ? (
        <textarea
          value={value}
          required={required}
          onChange={handleChange}
          rows={type === "code" ? 6 : 3}
          spellCheck={false}
          className={type}
        />
      ) : (
        <input
          value={value}
          required={required}
          onChange={handleChange}
          type={type}
          maxLength={type === "text" ? max : undefined}
          min={min}
          max={type === "number" ? max : undefined}
          step={step}
        />
      )}
      {hint && <small className="field-hint">{hint}</small>}
    </label>
  );
}

type CheckboxFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
};

function CheckboxField({ checked, onChange, children }: CheckboxFieldProps) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {children}
    </label>
  );
}

type FormFooterProps = {
  cancel: () => void;
  readOnly?: boolean;
};

function FormFooter({ cancel, readOnly }: FormFooterProps) {
  return (
    <footer>
      <button type="button" onClick={cancel}>
        กลับ
      </button>
      {!readOnly && <button className="primary">บันทึก</button>}
    </footer>
  );
}

/** ย้ายตำแหน่งรายการใน array โดยไม่แก้ array เดิม */
function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  const nextItems = [...items];
  const [movedItem] = nextItems.splice(fromIndex, 1);
  nextItems.splice(toIndex, 0, movedItem);
  return nextItems;
}

type OrderControlsProps = {
  index: number;
  total: number;
  onMove: (targetIndex: number) => void;
  onRemove: () => void;
};

function OrderControls({
  index,
  total,
  onMove,
  onRemove,
}: OrderControlsProps) {
  return (
    <div className="tools">
      <button
        type="button"
        aria-label="เลื่อนขึ้น"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label="เลื่อนลง"
        disabled={index === total - 1}
        onClick={() => onMove(index + 1)}
      >
        ↓
      </button>
      <button type="button" className="danger" onClick={onRemove}>
        นำออก
      </button>
    </div>
  );
}

export function ProblemEditor({ board, id, tab, save, cancel }: EditorProps) {
  const existingProblem = board.problems.find(
    (item) => item.problem_id === id,
  );

  const [problem, setProblem] = useState<Problem>(
    existingProblem ?? {
      title: "",
      category: "",
      statement: "",
      input_description: "",
      output_description: "",
      reference_solution: "",
      reference_language_id: board.languages[0]?.language_id ?? 0,
      languages: board.languages.map((language) => language.language_id),
      library_constraint_mode: "UNRESTRICTED",
      libraries: [],
      cases: [],
      max_score: 100,
      time_limit_sec: 1,
      memory_limit_mb: 256,
      semantic_threshold: 95,
    },
  );
  const [activeTab, setActiveTab] = useState(tab);

  const isReadOnly = Boolean(id) && fixedProblem(board, id!);

  function updateProblem(fields: Partial<Problem>) {
    setProblem({ ...problem, ...fields });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isReadOnly) {
      save({ kind: "problem", id, data: problem });
    }
  }

  function toggleAllowedLanguage(languageId: number, checked: boolean) {
    const nextLanguages = checked
      ? [...problem.languages, languageId]
      : problem.languages.filter((existingId) => existingId !== languageId);
    updateProblem({ languages: nextLanguages });
  }

  function updateLibraryRule(
    targetIndex: number,
    fields: Partial<Problem["libraries"][number]>,
  ) {
    const nextLibraries = problem.libraries.map((rule, index) =>
      index === targetIndex ? { ...rule, ...fields } : rule,
    );
    updateProblem({ libraries: nextLibraries });
  }

  function updateTestCase(
    targetIndex: number,
    fields: Partial<Problem["cases"][number]>,
  ) {
    const nextCases = problem.cases.map((testCase, index) =>
      index === targetIndex ? { ...testCase, ...fields } : testCase,
    );
    updateProblem({ cases: nextCases });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="tools tabs">
        <button
          type="button"
          aria-pressed={activeTab !== "cases"}
          onClick={() => setActiveTab("details")}
        >
          รายละเอียดโจทย์
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "cases"}
          onClick={() => setActiveTab("cases")}
        >
          ชุดทดสอบ ({problem.cases.length})
        </button>
      </div>

      {isReadOnly && (
        <p className="notice">
          โจทย์นี้อยู่ในรอบสอบที่ล็อกแล้ว เปิดดูได้อย่างเดียว
        </p>
      )}

      <fieldset
        disabled={isReadOnly}
        onInvalidCapture={() => setActiveTab("details")}
      >
        <section hidden={activeTab === "cases"}>
          <div className="grid2">
            <FormField
              label="ชื่อโจทย์"
              required
              max={200}
              value={problem.title}
              onChange={(title) => updateProblem({ title })}
            />
            <FormField
              label="หมวดหมู่"
              max={100}
              value={problem.category}
              onChange={(category) => updateProblem({ category })}
            />
          </div>

          <p className="field-hint">
            {existingProblem ? (
              <>
                รหัสโจทย์ <code>{existingProblem.problem_code}</code>
              </>
            ) : (
              "ระบบจะสร้างรหัสโจทย์ให้อัตโนมัติเมื่อบันทึก"
            )}
          </p>

          <FormField
            label="คำอธิบายโจทย์"
            required
            type="area"
            value={problem.statement}
            onChange={(statement) => updateProblem({ statement })}
          />

          <div className="grid2">
            <FormField
              label="ข้อมูลเข้า"
              type="area"
              value={problem.input_description}
              onChange={(input_description) =>
                updateProblem({ input_description })
              }
            />
            <FormField
              label="ผลลัพธ์"
              type="area"
              value={problem.output_description}
              onChange={(output_description) =>
                updateProblem({ output_description })
              }
            />
            <FormField
              type="number"
              required
              label="คะแนนเต็ม"
              value={problem.max_score}
              min={0.01}
              step="0.01"
              max={999.99}
              onChange={(value) => updateProblem({ max_score: Number(value) })}
            />
            <FormField
              type="number"
              required
              label="เวลารัน (วินาที)"
              value={problem.time_limit_sec}
              min={0.01}
              step="0.01"
              max={999.99}
              onChange={(value) =>
                updateProblem({ time_limit_sec: Number(value) })
              }
            />
            <FormField
              type="number"
              required
              label="RAM สูงสุดต่อการรัน (MB)"
              hint={`จำกัด RAM ที่โปรแกรมใช้ได้ในแต่ละชุดทดสอบ ระบบรองรับสูงสุด ${MAX_MEMORY_MB} MB`}
              value={problem.memory_limit_mb}
              min={1}
              step="1"
              max={MAX_MEMORY_MB}
              onChange={(value) =>
                updateProblem({ memory_limit_mb: Number(value) })
              }
            />
            <FormField
              type="number"
              required
              label="เกณฑ์ความเหมือน (%)"
              value={problem.semantic_threshold}
              min={0}
              step="0.01"
              max={100}
              onChange={(value) =>
                updateProblem({ semantic_threshold: Number(value) })
              }
            />
          </div>

          <h3>ภาษาที่อนุญาต</h3>
          <div className="tools">
            {board.languages.map((language) => (
              <CheckboxField
                key={language.language_id}
                checked={problem.languages.includes(language.language_id)}
                onChange={(checked) =>
                  toggleAllowedLanguage(language.language_id, checked)
                }
              >
                {languageName(language.language_code)}
              </CheckboxField>
            ))}
          </div>

          <div className="grid2">
            <label>
              ภาษาเฉลย
              <select
                value={problem.reference_language_id}
                onChange={(event) =>
                  updateProblem({
                    reference_language_id: Number(event.target.value),
                  })
                }
              >
                {board.languages.map((language) => (
                  <option
                    key={language.language_id}
                    value={language.language_id}
                  >
                    {languageName(language.language_code)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              นโยบาย Library
              <select
                value={problem.library_constraint_mode}
                onChange={(event) =>
                  updateProblem({
                    library_constraint_mode: event.target
                      .value as Problem["library_constraint_mode"],
                  })
                }
              >
                {Object.entries(policies).map(([policyKey, policyLabel]) => (
                  <option key={policyKey} value={policyKey}>
                    {policyLabel}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {problem.libraries.map((libraryRule, index) => (
            <div key={index} className="tools">
              <input
                required
                aria-label="ชื่อ Library"
                maxLength={100}
                value={libraryRule.library_name}
                onChange={(event) =>
                  updateLibraryRule(index, {
                    library_name: event.target.value,
                  })
                }
              />
              <select
                aria-label="กฎ Library"
                value={libraryRule.rule_type}
                onChange={(event) =>
                  updateLibraryRule(index, {
                    rule_type:
                      event.target.value === "ALLOWED"
                        ? "ALLOWED"
                        : "FORBIDDEN",
                  })
                }
              >
                <option value="ALLOWED">อนุญาต</option>
                <option value="FORBIDDEN">ห้ามใช้</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  updateProblem({
                    libraries: problem.libraries.filter(
                      (_, itemIndex) => itemIndex !== index,
                    ),
                  })
                }
              >
                นำออก
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              updateProblem({
                libraries: [
                  ...problem.libraries,
                  { library_name: "", rule_type: "FORBIDDEN" },
                ],
              })
            }
          >
            + เพิ่ม Library
          </button>

          <FormField
            label="โค้ดเฉลย"
            type="code"
            value={problem.reference_solution}
            onChange={(reference_solution) =>
              updateProblem({ reference_solution })
            }
          />
        </section>
      </fieldset>

      <fieldset
        hidden={activeTab !== "cases"}
        disabled={isReadOnly}
        onInvalidCapture={() => setActiveTab("cases")}
      >
        {problem.cases.map((testCase, index) => (
          <section key={index}>
            <div className="bar">
              <h3>ชุดทดสอบที่ {index + 1}</h3>
              <OrderControls
                index={index}
                total={problem.cases.length}
                onMove={(targetIndex) =>
                  updateProblem({
                    cases: moveItem(problem.cases, index, targetIndex),
                  })
                }
                onRemove={() =>
                  updateProblem({
                    cases: problem.cases.filter(
                      (_, itemIndex) => itemIndex !== index,
                    ),
                  })
                }
              />
            </div>

            <div className="grid2">
              <FormField
                label="Input"
                type="code"
                value={testCase.input_data}
                onChange={(input_data) => updateTestCase(index, { input_data })}
              />
              <FormField
                label="Expected output"
                type="code"
                value={testCase.expected_output}
                onChange={(expected_output) =>
                  updateTestCase(index, { expected_output })
                }
              />
              <FormField
                label="น้ำหนักคะแนน"
                type="number"
                required
                min={0.01}
                step="0.01"
                max={999.99}
                value={testCase.score_weight}
                onChange={(value) =>
                  updateTestCase(index, { score_weight: Number(value) })
                }
              />
              <CheckboxField
                checked={testCase.is_public}
                onChange={(is_public) => updateTestCase(index, { is_public })}
              >
                แสดงเป็นตัวอย่างให้นิสิต
              </CheckboxField>
            </div>
          </section>
        ))}

        <button
          type="button"
          onClick={() =>
            updateProblem({
              cases: [
                ...problem.cases,
                {
                  input_data: "",
                  expected_output: "",
                  score_weight: 1,
                  is_public: false,
                },
              ],
            })
          }
        >
          + เพิ่มชุดทดสอบ
        </button>
      </fieldset>

      <FormFooter cancel={cancel} readOnly={isReadOnly} />
    </form>
  );
}

type CourseEditorProps = {
  save: EditorProps["save"];
  cancel: EditorProps["cancel"];
};

const SEMESTERS = ["1", "2", "3", "ฤดูร้อน"];

export function CourseEditor({ save, cancel }: CourseEditorProps) {
  const currentBuddhistYear = String(new Date().getFullYear() + 543);
  const [semesterTerm, setSemesterTerm] = useState("1");
  const [academicYear, setAcademicYear] = useState(currentBuddhistYear);
  const [courseCode, setCourseCode] = useState("");
  const [courseName, setCourseName] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const courseData: TeachingCourse = {
      course_code: courseCode,
      course_name: courseName,
      semester: `${semesterTerm}/${academicYear}`,
    };
    save({ kind: "course", data: courseData });
  }

  return (
    <form onSubmit={handleSubmit}>
      <section>
        <FormField
          required
          label="รหัสวิชา"
          max={20}
          value={courseCode}
          onChange={setCourseCode}
        />
        <FormField
          required
          label="ชื่อวิชา"
          max={150}
          value={courseName}
          onChange={setCourseName}
        />
        <div className="grid2">
          <label>
            ปีการศึกษา (พ.ศ.) *
            <input
              required
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
            />
          </label>
          <label>
            ภาคเรียน *
            <select
              value={semesterTerm}
              onChange={(event) => setSemesterTerm(event.target.value)}
            >
              {SEMESTERS.map((term) => (
                <option key={term}>{term}</option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <FormFooter cancel={cancel} />
    </form>
  );
}

const EXAM_TABS = {
  details: "รายละเอียด",
  items: "ชุดข้อสอบ",
  people: "ผู้มีสิทธิ์สอบ",
};

const MAX_IMPORT_FILE_BYTES = 500_000;

export function ExamEditor({
  board,
  id,
  tab,
  save,
  cancel,
  courseId,
}: EditorProps & { courseId: number | null }) {
  const existingExam = board.exams.find((item) => item.exam_id === id);

  const [exam, setExam] = useState<Exam>(
    existingExam ?? {
      title: "",
      description: "",
      course_id: courseId,
      room_code: "",
      opens_at: "",
      closes_at: "",
      status: "DRAFT",
      is_public: false,
      is_approved: false,
      allow_review: false,
      leaderboard_enabled: true,
      items: [],
      emails: [],
    },
  );
  const [activeTab, setActiveTab] = useState(tab);
  const [importText, setImportText] = useState("");
  const [warningMessage, setWarningMessage] = useState("");

  function updateExam(fields: Partial<Exam>) {
    setExam({ ...exam, ...fields });
  }

  const isItemsLocked =
    Boolean(existingExam) &&
    (existingExam!.status !== "DRAFT" || locked(board, existingExam!.exam_id));

  const availableProblems = board.problems.filter(
    (problem) =>
      !exam.items.some((item) => item.problem_id === problem.problem_id),
  );

  const courseMembers = board.members.filter(
    (member) => member.course_id === exam.course_id,
  );

  const totalAssignedScore = exam.items.reduce(
    (sum, item) => sum + item.assigned_score,
    0,
  );

  function handleImportEmails() {
    const emailEntries = importText
      .toLowerCase()
      .split(/[\s,;]+/)
      .map((entry) => entry.replace(/^"|"$/g, ""))
      .filter(Boolean);

    const hasInvalidEmail = emailEntries.some(
      (entry) => !/^[^@\s]+@msu\.ac\.th$/.test(entry),
    );

    if (emailEntries.length === 0 || hasInvalidEmail) {
      setWarningMessage(
        "ใช้เฉพาะอีเมล @msu.ac.th คั่นด้วยช่องว่าง จุลภาค หรือขึ้นบรรทัดใหม่",
      );
      return;
    }

    const mergedEmails = Array.from(new Set([...exam.emails, ...emailEntries]));
    updateExam({ emails: mergedEmails });
    setImportText("");
    setWarningMessage("");
  }

  async function handleEmailFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    try {
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        throw new Error("file_too_large");
      }
      const fileContent = await file.text();
      setImportText(fileContent.replace(/^email\s*\r?\n/i, ""));
      setWarningMessage("");
    } catch {
      setWarningMessage("อ่านไฟล์ไม่ได้หรือไฟล์ใหญ่กว่า 500 KB");
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (importText.trim()) {
      setActiveTab("people");
      setWarningMessage("กดเพิ่มรายชื่อหรือล้างข้อความก่อนบันทึก");
      return;
    }

    save({ kind: "exam", id, data: exam });
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="tools tabs">
        {Object.entries(EXAM_TABS).map(([tabKey, tabLabel]) => (
          <button
            key={tabKey}
            type="button"
            aria-pressed={activeTab === tabKey}
            onClick={() => setActiveTab(tabKey)}
          >
            {tabLabel}
          </button>
        ))}
      </div>

      <section
        hidden={activeTab !== "details"}
        onInvalidCapture={() => setActiveTab("details")}
      >
        {existingExam && !existingExam.course_id && (
          <label>
            เลือกวิชาสำหรับรอบสอบเดิม *
            <select
              required
              value={exam.course_id ?? ""}
              onChange={(event) =>
                updateExam({ course_id: Number(event.target.value) || null })
              }
            >
              <option value="">เลือกวิชา</option>
              {board.courses.map((course) => (
                <option key={course.course_id} value={course.course_id}>
                  {course.course_code} · {course.course_name} ·{" "}
                  {course.semester}
                </option>
              ))}
            </select>
          </label>
        )}

        <FormField
          label="ชื่อรอบสอบ"
          required
          max={200}
          value={exam.title}
          onChange={(title) => updateExam({ title })}
        />
        <FormField
          label="คำชี้แจง"
          type="area"
          value={exam.description}
          onChange={(description) => updateExam({ description })}
        />

        <div className="grid2">
          <FormField
            label="เวลาเปิด (ไทย)"
            required
            type="datetime-local"
            value={exam.opens_at}
            onChange={(opens_at) => updateExam({ opens_at })}
          />
          <FormField
            label="เวลาปิด (ไทย)"
            required
            type="datetime-local"
            value={exam.closes_at}
            onChange={(closes_at) => updateExam({ closes_at })}
          />
          <FormField
            label="รหัสห้องสอบ"
            max={50}
            value={exam.room_code}
            onChange={(room_code) => updateExam({ room_code })}
          />
          <label>
            สถานะ
            <select
              value={exam.status}
              onChange={(event) =>
                updateExam({ status: event.target.value as Exam["status"] })
              }
            >
              {Object.entries(statuses).map(([statusKey, statusLabel]) => (
                <option key={statusKey} value={statusKey}>
                  {statusLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        <CheckboxField
          checked={exam.is_approved}
          onChange={(is_approved) => updateExam({ is_approved })}
        >
          อนุมัติให้แสดงรอบนี้แก่นิสิตเมื่อสถานะเป็นเปิดสอบ
        </CheckboxField>
        <CheckboxField
          checked={exam.allow_review}
          onChange={(allow_review) => updateExam({ allow_review })}
        >
          ให้ดูผลย้อนหลัง
        </CheckboxField>
        <CheckboxField
          checked={exam.leaderboard_enabled}
          onChange={(leaderboard_enabled) =>
            updateExam({ leaderboard_enabled })
          }
        >
          แสดงอันดับคะแนน
        </CheckboxField>
      </section>

      <section
        hidden={activeTab !== "items"}
        onInvalidCapture={() => setActiveTab("items")}
      >
        <h3>
          {exam.items.length} ข้อ · {totalAssignedScore} คะแนน
        </h3>
        {isItemsLocked && (
          <p>จัดชุดได้เมื่อเป็นฉบับร่างและยังไม่มีผู้ส่งคำตอบ</p>
        )}

        <fieldset disabled={isItemsLocked}>
          {exam.items.map((item, index) => {
            const problemTitle = board.problems.find(
              (problem) => problem.problem_id === item.problem_id,
            )?.title;

            return (
              <div key={item.problem_id} className="bar row">
                <strong>
                  {index + 1}. {problemTitle}
                </strong>
                <FormField
                  required
                  type="number"
                  step="0.01"
                  max={999.99}
                  min={0.01}
                  label="คะแนน"
                  value={item.assigned_score}
                  onChange={(value) =>
                    updateExam({
                      items: exam.items.map((existingItem, itemIndex) =>
                        itemIndex === index
                          ? { ...existingItem, assigned_score: Number(value) }
                          : existingItem,
                      ),
                    })
                  }
                />
                <OrderControls
                  index={index}
                  total={exam.items.length}
                  onMove={(targetIndex) =>
                    updateExam({
                      items: moveItem(exam.items, index, targetIndex),
                    })
                  }
                  onRemove={() =>
                    updateExam({
                      items: exam.items.filter(
                        (_, itemIndex) => itemIndex !== index,
                      ),
                    })
                  }
                />
              </div>
            );
          })}

          <label>
            เลือกโจทย์จากคลัง
            <select
              value=""
              onChange={(event) => {
                const selectedProblem = availableProblems.find(
                  (problem) =>
                    problem.problem_id === Number(event.target.value),
                );
                if (selectedProblem) {
                  updateExam({
                    items: [
                      ...exam.items,
                      {
                        problem_id: selectedProblem.problem_id,
                        assigned_score: selectedProblem.max_score,
                      },
                    ],
                  });
                }
              }}
            >
              <option value="">
                {availableProblems.length > 0
                  ? "เพิ่มโจทย์…"
                  : "ไม่มีโจทย์เพิ่มเติม"}
              </option>
              {availableProblems.map((problem) => (
                <option key={problem.problem_id} value={problem.problem_id}>
                  {problem.problem_code} · {problem.title}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      </section>

      <section hidden={activeTab !== "people"}>
        <CheckboxField
          checked={exam.is_public}
          onChange={(is_public) => updateExam({ is_public })}
        >
          เปิดให้สมาชิกวิชาทุกคนเข้าสอบ
        </CheckboxField>

        {!exam.is_public && (
          <fieldset>
            <legend>เลือกจากสมาชิกในวิชา</legend>
            {courseMembers.map((member) => (
              <CheckboxField
                key={member.email}
                checked={exam.emails.includes(member.email)}
                onChange={(checked) =>
                  updateExam({
                    emails: checked
                      ? [...exam.emails, member.email]
                      : exam.emails.filter(
                          (existingEmail) => existingEmail !== member.email,
                        ),
                  })
                }
              >
                {member.fullname} {member.email}
              </CheckboxField>
            ))}
          </fieldset>
        )}

        {exam.is_public && (
          <p>รายชื่อด้านล่างจะมีผลเมื่อปิดการเข้าถึงทั่วไป</p>
        )}

        <FormField
          label="อีเมลมหาวิทยาลัย (หนึ่งรายการต่อบรรทัด)"
          type="area"
          value={importText}
          onChange={setImportText}
        />

        <div className="tools">
          <label>
            นำเข้าไฟล์อีเมลคอลัมน์เดียว (.csv, .txt)
            <input
              type="file"
              accept=".csv,.txt"
              onChange={handleEmailFileUpload}
            />
          </label>
          <button type="button" onClick={handleImportEmails}>
            เพิ่มรายชื่อ
          </button>
        </div>

        {warningMessage && <p role="alert">{warningMessage}</p>}

        <h3>ผู้มีสิทธิ์สอบ {exam.emails.length} คน</h3>
        {exam.emails.map((email) => (
          <div key={email} className="bar row">
            {email}
            <button
              type="button"
              onClick={() =>
                updateExam({
                  emails: exam.emails.filter(
                    (existingEmail) => existingEmail !== email,
                  ),
                })
              }
            >
              นำออก
            </button>
          </div>
        ))}
      </section>

      <FormFooter cancel={cancel} />
    </form>
  );
}
