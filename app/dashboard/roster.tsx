import { useState, type FormEvent } from "react";
import type { Change, Member } from "./model";

type RosterProps = {
  course: number;
  members: Member[];
  save: (change: Change) => void;
  busy: boolean;
};

export default function Roster({ course, members, save, busy }: RosterProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [newEmail, setNewEmail] = useState("");

  const keyword = searchQuery.trim().toLowerCase();
  const filteredMembers = members.filter((member) => {
    const searchable = [member.email, member.fullname, member.student_no]
      .join(" ")
      .toLowerCase();
    return searchable.includes(keyword);
  });

  function updateMember(email: string, remove: boolean) {
    save({
      kind: "member",
      course_id: course,
      email: email.trim().toLowerCase(),
      remove,
    });
  }

  function handleAddSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateMember(newEmail, false);
  }

  function handleRemoveClick(memberEmail: string) {
    const confirmed = confirm(
      `นำ ${memberEmail} ออกจากวิชา? คะแนนเดิมจะยังอยู่ และนักเรียนเข้าร่วมใหม่ด้วยรหัสได้`,
    );
    if (confirmed) {
      updateMember(memberEmail, true);
    }
  }

  return (
    <details className="roster">
      <summary>
        รายชื่อนักเรียนในวิชา <span>{members.length} คน</span>
      </summary>

      <div className="roster-body">
        <form className="bar" onSubmit={handleAddSubmit}>
          <input
            type="email"
            required
            aria-label="อีเมลนักเรียน"
            placeholder="อีเมลนักเรียน @msu.ac.th"
            pattern=".+@msu[.]ac[.]th"
            maxLength={100}
            value={newEmail}
            onChange={(event) => setNewEmail(event.target.value.toLowerCase())}
          />
          <button className="teach-secondary" disabled={busy}>
            + เพิ่มนักเรียน
          </button>
        </form>

        <input
          type="search"
          aria-label="ค้นหานักเรียน"
          placeholder="ค้นหาชื่อ รหัสนิสิต หรืออีเมล"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
        />

        {filteredMembers.length === 0 && (
          <p>
            {members.length > 0
              ? "ไม่พบรายชื่อที่ค้นหา"
              : "ยังไม่มีนักเรียน เพิ่มด้วยอีเมลหรือส่งรหัสเข้าร่วมวิชา"}
          </p>
        )}

        <ul>
          {filteredMembers.map((member) => {
            const subDetails = [
              member.student_no,
              member.fullname ? member.email : "",
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <li key={member.email}>
                <div>
                  <strong>{member.fullname || member.email}</strong>
                  <br />
                  <small>{subDetails}</small>
                </div>
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() => handleRemoveClick(member.email)}
                >
                  นำออก
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
