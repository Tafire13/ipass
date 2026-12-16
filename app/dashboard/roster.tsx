import { useState } from "react";
import type { Member, Change } from "./model";

export default function Roster({
  course,
  members,
  save,
  busy,
}: {
  course: number;
  members: Member[];
  save: (c: Change) => void;
  busy: boolean;
}) {
  const [query, search] = useState("");
  const [email, edit] = useState("");
  const rows = members.filter((m) =>
    [m.email, m.fullname, m.student_no]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function change(email: string, remove: boolean) {
    save({
      kind: "member",
      course_id: course,
      email: email.trim().toLowerCase(),
      remove,
    });
  }
  return (
    <details className="roster">
      <summary>
        รายชื่อนักเรียนในวิชา <span>{members.length} คน</span>
      </summary>
      <div className="roster-body">
        <form
          className="bar"
          onSubmit={(e) => {
            e.preventDefault();
            change(email, false);
          }}
        >
          <input
            type="email"
            required
            aria-label="อีเมลนักเรียน"
            placeholder="อีเมลนักเรียน @msu.ac.th"
            pattern=".+@msu[.]ac[.]th"
            maxLength={100}
            value={email}
            onChange={(e) => edit(e.target.value.toLowerCase())}
          />
          <button className="teach-secondary" disabled={busy}>
            + เพิ่มนักเรียน
          </button>
        </form>
        <input
          type="search"
          aria-label="ค้นหานักเรียน"
          placeholder="ค้นหาชื่อ รหัสนิสิต หรืออีเมล"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {!rows.length && (
          <p>
            {members.length
              ? "ไม่พบรายชื่อที่ค้นหา"
              : "ยังไม่มีนักเรียน เพิ่มด้วยอีเมลหรือส่งรหัสเข้าร่วมวิชา"}
          </p>
        )}
        <ul>
          {rows.map((m) => (
            <li key={m.email}>
              <div>
                <strong>{m.fullname || m.email}</strong>
                <br />
                <small>
                  {[m.student_no, m.fullname && m.email]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </div>
              <button
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "นำ " +
                        m.email +
                        " ออกจากวิชา? คะแนนเดิมจะยังอยู่ และนักเรียนเข้าร่วมใหม่ด้วยรหัสได้",
                    )
                  )
                    change(m.email, true);
                }}
              >
                นำออก
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
