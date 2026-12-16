import { useState, type ReactNode } from "react";
import { languageName } from "../../lib/language-name";
import { MAX_MEMORY_MB } from "../../lib/runner-limits";
import {
  policies,
  statuses,
  locked,
  fixedProblem,
  type Board,
  type Change,
  type Exam,
  type TeachingCourse,
  type Problem,
} from "./model";

type Props = {
  board: Board;
  id?: number;
  tab: string;
  save: (change: Change) => void;
  cancel: () => void;
};
function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  max,
  step,
  min,
  hint,
}: {
  label: string;
  value: string | number;
  onChange: (s: string) => void;
  type?: string;
  required?: boolean;
  max?: number;
  step?: string;
  min?: number;
  hint?: string;
}) {
  const shared = {
    value,
    required,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.target.value),
  };
  return (
    <label>
      {label}
      {required ? " *" : ""}
      {type === "area" || type === "code" ? (
        <textarea
          {...shared}
          rows={type === "code" ? 6 : 3}
          spellCheck={false}
          className={type}
        />
      ) : (
        <input
          {...shared}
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
function Tick({
  value,
  set,
  children,
}: {
  value: boolean;
  set: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
      {children}
    </label>
  );
}
function Finish({
  cancel,
  disabled,
}: {
  cancel: () => void;
  disabled?: boolean;
}) {
  return (
    <footer>
      <button type="button" onClick={cancel}>
        กลับ
      </button>
      {!disabled && <button className="primary">บันทึก</button>}
    </footer>
  );
}
function move<T>(list: T[], from: number, to: number) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
function Order({
  i,
  length,
  shift,
  remove,
}: {
  i: number;
  length: number;
  shift: (to: number) => void;
  remove: () => void;
}) {
  return (
    <div className="tools">
      <button
        type="button"
        aria-label="เลื่อนขึ้น"
        disabled={!i}
        onClick={() => shift(i - 1)}
      >
        ↑
      </button>
      <button
        type="button"
        aria-label="เลื่อนลง"
        disabled={i === length - 1}
        onClick={() => shift(i + 1)}
      >
        ↓
      </button>
      <button type="button" className="danger" onClick={remove}>
        นำออก
      </button>
    </div>
  );
}

export function ProblemEditor({ board, id, tab, save, cancel }: Props) {
  const initial = board.problems.find((p) => p.problem_id === id);
  const [p, update] = useState<Problem>(
    initial ?? {
      title: "",
      category: "",
      statement: "",
      input_description: "",
      output_description: "",
      reference_solution: "",
      reference_language_id: board.languages[0]?.language_id ?? 0,
      languages: board.languages.map((l) => l.language_id),
      library_constraint_mode: "UNRESTRICTED",
      libraries: [],
      cases: [],
      max_score: 100,
      time_limit_sec: 1,
      memory_limit_mb: 256,
      semantic_threshold: 95,
    },
  );
  const readonly = !!id && fixedProblem(board, id);
  const patch = (fields: Partial<Problem>) => update({ ...p, ...fields });
  const [section, setSection] = useState(tab);
  const nums = {
    max_score: "คะแนนเต็ม",
    time_limit_sec: "เวลารัน (วินาที)",
    memory_limit_mb: "RAM สูงสุดต่อการรัน (MB)",
    semantic_threshold: "เกณฑ์ความเหมือน (%)",
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!readonly) save({ kind: "problem", id, data: p });
      }}
    >
      <div className="tools tabs">
        <button
          type="button"
          aria-pressed={section !== "cases"}
          onClick={() => setSection("details")}
        >
          รายละเอียดโจทย์
        </button>
        <button
          type="button"
          aria-pressed={section === "cases"}
          onClick={() => setSection("cases")}
        >
          ชุดทดสอบ ({p.cases.length})
        </button>
      </div>
      {readonly && (
        <p className="notice">โจทย์นี้อยู่ในรอบสอบที่ล็อกแล้ว เปิดดูได้อย่างเดียว</p>
      )}
      <fieldset
        disabled={readonly}
        onInvalidCapture={() => setSection("details")}
      >
        <section hidden={section === "cases"}>
          <div className="grid2">
            <Field
              label="ชื่อโจทย์"
              required
              max={200}
              value={p.title}
              onChange={(title) => patch({ title })}
            />
            <Field
              label="หมวดหมู่"
              max={100}
              value={p.category}
              onChange={(category) => patch({ category })}
            />
          </div>
          <p className="field-hint">
            {initial ? (
              <>
                รหัสโจทย์ <code>{initial.problem_code}</code>
              </>
            ) : (
              "ระบบจะสร้างรหัสโจทย์ให้อัตโนมัติเมื่อบันทึก"
            )}
          </p>
          <Field
            label="คำอธิบายโจทย์"
            required
            type="area"
            value={p.statement}
            onChange={(statement) => patch({ statement })}
          />
          <div className="grid2">
            <Field
              label="ข้อมูลเข้า"
              type="area"
              value={p.input_description}
              onChange={(input_description) => patch({ input_description })}
            />
            <Field
              label="ผลลัพธ์"
              type="area"
              value={p.output_description}
              onChange={(output_description) => patch({ output_description })}
            />
            {(Object.keys(nums) as (keyof typeof nums)[]).map((k) => (
              <Field
                key={k}
                type="number"
                required
                label={nums[k]}
                hint={
                  k === "memory_limit_mb"
                    ? `จำกัด RAM ที่โปรแกรมใช้ได้ในแต่ละชุดทดสอบ ระบบรองรับสูงสุด ${MAX_MEMORY_MB} MB`
                    : undefined
                }
                value={p[k]}
                min={
                  k === "semantic_threshold"
                    ? 0
                    : k === "memory_limit_mb"
                      ? 1
                      : 0.01
                }
                step={k === "memory_limit_mb" ? "1" : "0.01"}
                max={
                  k === "semantic_threshold"
                    ? 100
                    : k === "memory_limit_mb"
                      ? MAX_MEMORY_MB
                      : 999.99
                }
                onChange={(v) => patch({ [k]: Number(v) })}
              />
            ))}
          </div>
          <h3>ภาษาที่อนุญาต</h3>
          <div className="tools">
            {board.languages.map((l) => (
              <Tick
                key={l.language_id}
                value={p.languages.includes(l.language_id)}
                set={(v) =>
                  patch({
                    languages: v
                      ? [...p.languages, l.language_id]
                      : p.languages.filter((x) => x !== l.language_id),
                  })
                }
              >
                {languageName(l.language_code)}
              </Tick>
            ))}
          </div>
          <div className="grid2">
            <label>
              ภาษาเฉลย
              <select
                value={p.reference_language_id}
                onChange={(e) =>
                  patch({ reference_language_id: Number(e.target.value) })
                }
              >
                {board.languages.map((l) => (
                  <option key={l.language_id} value={l.language_id}>
                    {languageName(l.language_code)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              นโยบาย Library
              <select
                value={p.library_constraint_mode}
                onChange={(e) =>
                  patch({
                    library_constraint_mode: e.target
                      .value as Problem["library_constraint_mode"],
                  })
                }
              >
                {Object.entries(policies).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {p.libraries.map((l, i) => (
            <div key={i} className="tools">
              <input
                required
                aria-label="ชื่อ Library"
                maxLength={100}
                value={l.library_name}
                onChange={(e) =>
                  patch({
                    libraries: p.libraries.map((x, j) =>
                      i === j ? { ...x, library_name: e.target.value } : x,
                    ),
                  })
                }
              />
              <select
                aria-label="กฎ Library"
                value={l.rule_type}
                onChange={(e) =>
                  patch({
                    libraries: p.libraries.map((x, j) =>
                      i === j
                        ? {
                            ...x,
                            rule_type:
                              e.target.value === "ALLOWED"
                                ? "ALLOWED"
                                : "FORBIDDEN",
                          }
                        : x,
                    ),
                  })
                }
              >
                <option value="ALLOWED">อนุญาต</option>
                <option value="FORBIDDEN">ห้ามใช้</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  patch({ libraries: p.libraries.filter((_, j) => i !== j) })
                }
              >
                นำออก
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              patch({
                libraries: [
                  ...p.libraries,
                  { library_name: "", rule_type: "FORBIDDEN" },
                ],
              })
            }
          >
            + เพิ่ม Library
          </button>
          <Field
            label="โค้ดเฉลย"
            type="code"
            value={p.reference_solution}
            onChange={(reference_solution) => patch({ reference_solution })}
          />
        </section>
      </fieldset>
      <fieldset
        hidden={section !== "cases"}
        disabled={readonly}
        onInvalidCapture={() => setSection("cases")}
      >
        {p.cases.map((c, i) => {
          const edit = (fields: Partial<typeof c>) =>
            patch({
              cases: p.cases.map((x, j) => (i === j ? { ...x, ...fields } : x)),
            });
          return (
            <section key={i}>
              <div className="bar">
                <h3>ชุดทดสอบที่ {i + 1}</h3>
                <Order
                  i={i}
                  length={p.cases.length}
                  shift={(to) => patch({ cases: move(p.cases, i, to) })}
                  remove={() =>
                    patch({ cases: p.cases.filter((_, j) => i !== j) })
                  }
                />
              </div>
              <div className="grid2">
                <Field
                  label="Input"
                  type="code"
                  value={c.input_data}
                  onChange={(input_data) => edit({ input_data })}
                />
                <Field
                  label="Expected output"
                  type="code"
                  value={c.expected_output}
                  onChange={(expected_output) => edit({ expected_output })}
                />
                <Field
                  label="น้ำหนักคะแนน"
                  type="number"
                  required
                  min={0.01}
                  step="0.01"
                  max={999.99}
                  value={c.score_weight}
                  onChange={(v) => edit({ score_weight: Number(v) })}
                />
                <Tick
                  value={c.is_public}
                  set={(is_public) => edit({ is_public })}
                >
                  แสดงเป็นตัวอย่างให้นิสิต
                </Tick>
              </div>
            </section>
          );
        })}
        <button
          type="button"
          onClick={() =>
            patch({
              cases: [
                ...p.cases,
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
      <Finish cancel={cancel} disabled={readonly} />
    </form>
  );
}

export function CourseEditor({
  save,
  cancel,
}: {
  save: Props["save"];
  cancel: Props["cancel"];
}) {
  const [term, setTerm] = useState("1");
  const [year, setYear] = useState(String(new Date().getFullYear() + 543));
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data: TeachingCourse = {
          course_code: code,
          course_name: name,
          semester: term + "/" + year,
        };
        save({ kind: "course", data });
      }}
    >
      <section>
        <Field
          required
          label="รหัสวิชา"
          max={20}
          value={code}
          onChange={setCode}
        />
        <Field
          required
          label="ชื่อวิชา"
          max={150}
          value={name}
          onChange={setName}
        />
        <div className="grid2">
          <label>
            ปีการศึกษา (พ.ศ.) *
            <input
              required
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
          <label>
            ภาคเรียน *
            <select value={term} onChange={(e) => setTerm(e.target.value)}>
              {["1", "2", "3", "ฤดูร้อน"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
      </section>
      <Finish cancel={cancel} />
    </form>
  );
}

export function ExamEditor({
  board,
  id,
  tab,
  save,
  cancel,
  courseId,
}: Props & { courseId: number | null }) {
  const initial = board.exams.find((e) => e.exam_id === id);
  const [exam, update] = useState<Exam>(
    initial ?? {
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
  const [section, setSection] = useState(tab);
  const [importText, setImportText] = useState("");
  const [warning, warn] = useState("");
  const patch = (fields: Partial<Exam>) => update({ ...exam, ...fields });
  const frozen =
    !!initial && (initial.status !== "DRAFT" || locked(board, initial.exam_id));
  const available = board.problems.filter(
    (p) => !exam.items.some((x) => x.problem_id === p.problem_id),
  );
  function importList() {
    const entries = importText
      .toLowerCase()
      .split(/[\s,;]+/)
      .map((x) => x.replace(/^"|"$/g, ""))
      .filter(Boolean);
    if (
      !entries.length ||
      entries.some((x) => !/^[^@\s]+@msu\.ac\.th$/.test(x))
    ) {
      warn("ใช้เฉพาะอีเมล @msu.ac.th คั่นด้วยช่องว่าง จุลภาค หรือขึ้นบรรทัดใหม่");
      return;
    }
    patch({ emails: [...new Set([...exam.emails, ...entries])] });
    setImportText("");
    warn("");
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (importText.trim()) {
          setSection("people");
          warn("กดเพิ่มรายชื่อหรือล้างข้อความก่อนบันทึก");
          return;
        }
        save({ kind: "exam", id, data: exam });
      }}
    >
      <div className="tools tabs">
        {Object.entries({
          details: "รายละเอียด",
          items: "ชุดข้อสอบ",
          people: "ผู้มีสิทธิ์สอบ",
        }).map(([v, t]) => (
          <button
            type="button"
            aria-pressed={section === v}
            key={v}
            onClick={() => setSection(v)}
          >
            {t}
          </button>
        ))}
      </div>
      <section
        hidden={section !== "details"}
        onInvalidCapture={() => setSection("details")}
      >
        {initial && !initial.course_id && (
          <label>
            เลือกวิชาสำหรับรอบสอบเดิม *
            <select
              required
              value={exam.course_id ?? ""}
              onChange={(event) =>
                patch({ course_id: Number(event.target.value) || null })
              }
            >
              <option value="">เลือกวิชา</option>
              {board.courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.course_code} · {c.course_name} · {c.semester}
                </option>
              ))}
            </select>
          </label>
        )}
        <Field
          label="ชื่อรอบสอบ"
          required
          max={200}
          value={exam.title}
          onChange={(title) => patch({ title })}
        />
        <Field
          label="คำชี้แจง"
          type="area"
          value={exam.description}
          onChange={(description) => patch({ description })}
        />
        <div className="grid2">
          <Field
            label="เวลาเปิด (ไทย)"
            required
            type="datetime-local"
            value={exam.opens_at}
            onChange={(opens_at) => patch({ opens_at })}
          />
          <Field
            label="เวลาปิด (ไทย)"
            required
            type="datetime-local"
            value={exam.closes_at}
            onChange={(closes_at) => patch({ closes_at })}
          />
          <Field
            label="รหัสห้องสอบ"
            max={50}
            value={exam.room_code}
            onChange={(room_code) => patch({ room_code })}
          />
          <label>
            สถานะ
            <select
              value={exam.status}
              onChange={(e) =>
                patch({ status: e.target.value as Exam["status"] })
              }
            >
              {Object.entries(statuses).map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Tick
          value={exam.is_approved}
          set={(is_approved) => patch({ is_approved })}
        >
          อนุมัติให้แสดงรอบนี้แก่นิสิตเมื่อสถานะเป็นเปิดสอบ
        </Tick>
        <Tick
          value={exam.allow_review}
          set={(allow_review) => patch({ allow_review })}
        >
          ให้ดูผลย้อนหลัง
        </Tick>
        <Tick
          value={exam.leaderboard_enabled}
          set={(leaderboard_enabled) => patch({ leaderboard_enabled })}
        >
          แสดงอันดับคะแนน
        </Tick>
      </section>
      <section
        hidden={section !== "items"}
        onInvalidCapture={() => setSection("items")}
      >
        <h3>
          {exam.items.length} ข้อ ·{" "}
          {exam.items.reduce((sum, x) => sum + x.assigned_score, 0)} คะแนน
        </h3>
        {frozen && <p>จัดชุดได้เมื่อเป็นฉบับร่างและยังไม่มีผู้ส่งคำตอบ</p>}
        <fieldset disabled={frozen}>
          {exam.items.map((item, i) => (
            <div key={item.problem_id} className="bar row">
              <strong>
                {i + 1}.{" "}
                {
                  board.problems.find((p) => p.problem_id === item.problem_id)
                    ?.title
                }
              </strong>
              <Field
                required
                type="number"
                step="0.01"
                max={999.99}
                min={0.01}
                label="คะแนน"
                value={item.assigned_score}
                onChange={(v) =>
                  patch({
                    items: exam.items.map((x, j) =>
                      i === j ? { ...x, assigned_score: Number(v) } : x,
                    ),
                  })
                }
              />
              <Order
                i={i}
                length={exam.items.length}
                shift={(to) => patch({ items: move(exam.items, i, to) })}
                remove={() =>
                  patch({ items: exam.items.filter((_, j) => i !== j) })
                }
              />
            </div>
          ))}
          <label>
            เลือกโจทย์จากคลัง
            <select
              value=""
              onChange={(e) => {
                const p = available.find(
                  (x) => x.problem_id === Number(e.target.value),
                );
                if (p)
                  patch({
                    items: [
                      ...exam.items,
                      { problem_id: p.problem_id, assigned_score: p.max_score },
                    ],
                  });
              }}
            >
              <option value="">
                {available.length ? "เพิ่มโจทย์…" : "ไม่มีโจทย์เพิ่มเติม"}
              </option>
              {available.map((p) => (
                <option key={p.problem_id} value={p.problem_id}>
                  {p.problem_code} · {p.title}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      </section>
      <section hidden={section !== "people"}>
        <Tick value={exam.is_public} set={(is_public) => patch({ is_public })}>
          เปิดให้สมาชิกวิชาทุกคนเข้าสอบ
        </Tick>
        {!exam.is_public && (
          <fieldset>
            <legend>เลือกจากสมาชิกในวิชา</legend>
            {board.members
              .filter((m) => m.course_id === exam.course_id)
              .map((m) => (
                <Tick
                  key={m.email}
                  value={exam.emails.includes(m.email)}
                  set={(checked) =>
                    patch({
                      emails: checked
                        ? [...exam.emails, m.email]
                        : exam.emails.filter((e) => e !== m.email),
                    })
                  }
                >
                  {m.fullname} {m.email}
                </Tick>
              ))}
          </fieldset>
        )}
        {exam.is_public && <p>รายชื่อด้านล่างจะมีผลเมื่อปิดการเข้าถึงทั่วไป</p>}
        <Field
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
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  if (file.size > 500000) throw Error();
                  setImportText(
                    (await file.text()).replace(/^email\s*\r?\n/i, ""),
                  );
                  warn("");
                } catch {
                  warn("อ่านไฟล์ไม่ได้หรือไฟล์ใหญ่กว่า 500 KB");
                }
              }}
            />
          </label>
          <button type="button" onClick={importList}>
            เพิ่มรายชื่อ
          </button>
        </div>
        {warning && <p role="alert">{warning}</p>}
        <h3>ผู้มีสิทธิ์สอบ {exam.emails.length} คน</h3>
        {exam.emails.map((email) => (
          <div key={email} className="bar row">
            {email}
            <button
              type="button"
              onClick={() =>
                patch({ emails: exam.emails.filter((x) => x !== email) })
              }
            >
              นำออก
            </button>
          </div>
        ))}
      </section>
      <Finish cancel={cancel} />
    </form>
  );
}
