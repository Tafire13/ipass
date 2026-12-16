import { useState } from "react";
import type { Board } from "./model";
import { languageName } from "../../lib/language-name";

async function download(rows: (string | number | null)[][]) {
  const { strToU8, zipSync } = await import("fflate");
  const escape = (s: string) =>
    s
      .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const xml = rows
    .map(
      (row) =>
        "<row>" +
        row
          .map((v) =>
            typeof v === "number"
              ? "<c><v>" + v + "</v></c>"
              : '<c t="inlineStr"><is><t>' + escape(v ?? "") + "</t></is></c>",
          )
          .join("") +
        "</row>",
    )
    .join("");
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  function link(type: string, target: string) {
    return strToU8(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`,
    );
  }
  const zip = zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": link("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="ผลสอบ" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": link("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": strToU8(
      `<worksheet xmlns="${sheet}"><cols><col min="1" max="11" width="24" customWidth="1"/></cols><sheetData>${xml}</sheetData></worksheet>`,
    ),
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(zip)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  a.download = "IPASS-results.xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Report({
  board,
  selected,
}: {
  board: Board;
  selected?: number;
}) {
  const [exam, setExam] = useState(selected ?? 0);
  const [term, search] = useState("");
  const [error, setError] = useState(false);
  const rows = board.attempts.filter(
    (r) =>
      (!exam || r.exam_id === exam) &&
      [r.fullname, r.email, r.student_no]
        .join(" ")
        .toLowerCase()
        .includes(term.trim().toLowerCase()),
  );
  const graded = rows.flatMap((r) =>
    r.final_score === null ? [] : [r.final_score],
  );
  const examName = (id: number) =>
    board.exams.find((e) => e.exam_id === id)?.title ?? "";
  const problem = (id: number) =>
    board.problems.find((p) => p.problem_id === id)?.title ?? "";
  return (
    <section>
      <div className="bar">
        <select
          aria-label="รอบสอบ"
          value={exam}
          onChange={(e) => setExam(Number(e.target.value))}
        >
          <option value={0}>ทุกรอบสอบ</option>
          {board.exams.map((e) => (
            <option key={e.exam_id} value={e.exam_id}>
              {e.title}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="ค้นหานิสิต"
          placeholder="ชื่อ รหัสนิสิต หรืออีเมล"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
        <button
          className="primary"
          disabled={!rows.length}
          onClick={() =>
            download([
              [
                "รอบสอบ",
                "โจทย์",
                "รหัสนิสิต",
                "ชื่อ",
                "อีเมล",
                "ครั้งที่",
                "ภาษาที่ใช้",
                "เวลาส่ง",
                "สถานะ",
                "ผ่าน/ทั้งหมด",
                "คะแนน",
              ],
              ...rows.map((r) => [
                examName(r.exam_id),
                problem(r.problem_id),
                r.student_no,
                r.fullname,
                r.email,
                r.attempt_no,
                languageName(r.display_name),
                r.submitted_at,
                r.status,
                r.passed_cases + "/" + r.total_cases,
                r.final_score,
              ]),
            ]).catch(() => setError(true))
          }
        >
          ส่งออก Excel
        </button>
      </div>
      {error && <p role="alert">สร้างไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง</p>}
      <p>
        ส่ง {rows.length} ครั้ง · ตรวจแล้ว {graded.length} ครั้ง · คะแนนเฉลี่ยต่อครั้ง{" "}
        {graded.length
          ? (graded.reduce((a, b) => a + b, 0) / graded.length).toFixed(2)
          : "—"}
      </p>
      {!rows.length && <p className="empty">ยังไม่มีผลการส่งคำตอบที่ตรงกับเงื่อนไข</p>}
      {rows.map((r) => (
        <details key={r.submission_id}>
          <summary className="report-heading">
            <span>
              {r.fullname}
              <small>{r.student_no ?? r.email}</small>
            </span>
            <span>
              {problem(r.problem_id)}
              <small>
                {examName(r.exam_id)} · ครั้งที่ {r.attempt_no}
              </small>
            </span>
            <b>
              {r.status} ·{" "}
              {r.final_score === null ? "รอคะแนน" : r.final_score + " คะแนน"}
            </b>
          </summary>
          <p>
            {r.submitted_at} · {languageName(r.display_name)} ·{" "}
            {r.runtime_ms ?? "—"} ms · {r.memory_kb ?? "—"} KB
          </p>
          <pre>{r.source_code}</pre>
          {r.error_message && <pre>{r.error_message}</pre>}
          <h3>
            ผ่าน {r.passed_cases}/{r.total_cases} ชุดทดสอบ
          </h3>
          {r.results.map((t, i) => (
            <div key={i}>
              ชุดที่ {t.order_no} · {t.is_passed ? "ผ่าน" : "ไม่ผ่าน"} ·{" "}
              {t.runtime_ms ?? "—"} ms<pre>{t.actual_output}</pre>
            </div>
          ))}
          <h3>ผลประเมิน</h3>
          <p>
            ตรรกะ {r.logic_similarity ?? "—"} · ผลลัพธ์{" "}
            {r.semantic_similarity ?? "—"} · คุณภาพโค้ด{" "}
            {r.code_quality_score ?? "—"} · Library{" "}
            {r.library_compliant === null
              ? "—"
              : r.library_compliant
                ? "ผ่าน"
                : "ไม่ผ่าน"}
          </p>
          <p>{r.ai_feedback}</p>
        </details>
      ))}
    </section>
  );
}
