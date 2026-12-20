import { useState } from "react";
import type { Board } from "./model";
import { languageName } from "../../lib/language-name";

type CellValue = string | number | null;

type ReportProps = {
  board: Board;
  selected?: number;
};

const EXCEL_REL_NS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const EXCEL_SHEET_NS =
  "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

function escapeXmlText(text: string): string {
  return text
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function buildCellXml(value: CellValue): string {
  if (typeof value === "number") {
    return `<c><v>${value}</v></c>`;
  }
  return `<c t="inlineStr"><is><t>${escapeXmlText(value ?? "")}</t></is></c>`;
}

function buildWorksheetXml(rows: CellValue[][]): string {
  const rowsXml = rows
    .map((row) => `<row>${row.map(buildCellXml).join("")}</row>`)
    .join("");

  return (
    `<worksheet xmlns="${EXCEL_SHEET_NS}">` +
    `<cols><col min="1" max="11" width="24" customWidth="1"/></cols>` +
    `<sheetData>${rowsXml}</sheetData>` +
    `</worksheet>`
  );
}

/** สร้างและดาวน์โหลดไฟล์ Excel (.xlsx) บนฝั่งเบราว์เซอร์ด้วย fflate */
async function exportResultsToExcel(rows: CellValue[][]) {
  const { strToU8, zipSync } = await import("fflate");

  function buildRelationshipXml(type: string, target: string) {
    return strToU8(
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="${EXCEL_REL_NS}/${type}" Target="${target}"/>` +
        `</Relationships>`,
    );
  }

  const zipArchive = zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>` +
        `</Types>`,
    ),
    "_rels/.rels": buildRelationshipXml("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns="${EXCEL_SHEET_NS}" xmlns:r="${EXCEL_REL_NS}">` +
        `<sheets><sheet name="ผลสอบ" sheetId="1" r:id="rId1"/></sheets>` +
        `</workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": buildRelationshipXml(
      "worksheet",
      "worksheets/sheet1.xml",
    ),
    "xl/worksheets/sheet1.xml": strToU8(buildWorksheetXml(rows)),
  });

  const blob = new Blob([new Uint8Array(zipArchive)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const downloadUrl = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "IPASS-results.xlsx";
  link.click();

  setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
}

export default function Report({ board, selected }: ReportProps) {
  const [selectedExamId, setSelectedExamId] = useState(selected ?? 0);
  const [searchQuery, setSearchQuery] = useState("");
  const [hasExportError, setHasExportError] = useState(false);

  const keyword = searchQuery.trim().toLowerCase();

  const filteredAttempts = board.attempts.filter((attempt) => {
    const matchesExam =
      selectedExamId === 0 || attempt.exam_id === selectedExamId;
    const matchesStudent = [attempt.fullname, attempt.email, attempt.student_no]
      .join(" ")
      .toLowerCase()
      .includes(keyword);
    return matchesExam && matchesStudent;
  });

  const gradedScores = filteredAttempts
    .map((attempt) => attempt.final_score)
    .filter((score): score is number => score !== null);

  const averageScore =
    gradedScores.length > 0
      ? (
          gradedScores.reduce((total, score) => total + score, 0) /
          gradedScores.length
        ).toFixed(2)
      : "—";

  function getExamTitle(examId: number): string {
    return board.exams.find((exam) => exam.exam_id === examId)?.title ?? "";
  }

  function getProblemTitle(problemId: number): string {
    return (
      board.problems.find((problem) => problem.problem_id === problemId)
        ?.title ?? ""
    );
  }

  async function handleExportExcel() {
    setHasExportError(false);

    const headerRow: CellValue[] = [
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
    ];

    const dataRows: CellValue[][] = filteredAttempts.map((attempt) => [
      getExamTitle(attempt.exam_id),
      getProblemTitle(attempt.problem_id),
      attempt.student_no,
      attempt.fullname,
      attempt.email,
      attempt.attempt_no,
      languageName(attempt.display_name),
      attempt.submitted_at,
      attempt.status,
      `${attempt.passed_cases}/${attempt.total_cases}`,
      attempt.final_score,
    ]);

    try {
      await exportResultsToExcel([headerRow, ...dataRows]);
    } catch {
      setHasExportError(true);
    }
  }

  return (
    <section>
      <div className="bar">
        <select
          aria-label="รอบสอบ"
          value={selectedExamId}
          onChange={(event) => setSelectedExamId(Number(event.target.value))}
        >
          <option value={0}>ทุกรอบสอบ</option>
          {board.exams.map((exam) => (
            <option key={exam.exam_id} value={exam.exam_id}>
              {exam.title}
            </option>
          ))}
        </select>

        <input
          type="search"
          aria-label="ค้นหานิสิต"
          placeholder="ชื่อ รหัสนิสิต หรืออีเมล"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />

        <button
          className="primary"
          disabled={filteredAttempts.length === 0}
          onClick={handleExportExcel}
        >
          ส่งออก Excel
        </button>
      </div>

      {hasExportError && (
        <p role="alert">สร้างไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง</p>
      )}

      <p>
        ส่ง {filteredAttempts.length} ครั้ง · ตรวจแล้ว {gradedScores.length}{" "}
        ครั้ง · คะแนนเฉลี่ยต่อครั้ง {averageScore}
      </p>

      {filteredAttempts.length === 0 && (
        <p className="empty">ยังไม่มีผลการส่งคำตอบที่ตรงกับเงื่อนไข</p>
      )}

      {filteredAttempts.map((attempt) => (
        <details key={attempt.submission_id}>
          <summary className="report-heading">
            <span>
              {attempt.fullname}
              <small>{attempt.student_no ?? attempt.email}</small>
            </span>
            <span>
              {getProblemTitle(attempt.problem_id)}
              <small>
                {getExamTitle(attempt.exam_id)} · ครั้งที่ {attempt.attempt_no}
              </small>
            </span>
            <b>
              {attempt.status} ·{" "}
              {attempt.final_score === null
                ? "รอคะแนน"
                : `${attempt.final_score} คะแนน`}
            </b>
          </summary>

          <p>
            {attempt.submitted_at} · {languageName(attempt.display_name)} ·{" "}
            {attempt.runtime_ms ?? "—"} ms · {attempt.memory_kb ?? "—"} KB
          </p>

          <pre>{attempt.source_code}</pre>
          {attempt.error_message && <pre>{attempt.error_message}</pre>}

          <h3>
            ผ่าน {attempt.passed_cases}/{attempt.total_cases} ชุดทดสอบ
          </h3>

          {attempt.results.map((testResult, index) => (
            <div key={index}>
              ชุดที่ {testResult.order_no} ·{" "}
              {testResult.is_passed ? "ผ่าน" : "ไม่ผ่าน"} ·{" "}
              {testResult.runtime_ms ?? "—"} ms
              <pre>{testResult.actual_output}</pre>
            </div>
          ))}

          <h3>ผลประเมิน</h3>
          <p>
            ตรรกะ {attempt.logic_similarity ?? "—"} · ผลลัพธ์{" "}
            {attempt.semantic_similarity ?? "—"} · คุณภาพโค้ด{" "}
            {attempt.code_quality_score ?? "—"} · Library{" "}
            {attempt.library_compliant === null
              ? "—"
              : attempt.library_compliant
                ? "ผ่าน"
                : "ไม่ผ่าน"}
          </p>
          <p>{attempt.ai_feedback}</p>
        </details>
      ))}
    </section>
  );
}
