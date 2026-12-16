"use client";
import { useState } from "react";
import type { PublicPaper } from "../../lib/live-exam";
import ExamWorkspace from "./workspace";
import Link from "next/link";
export type Live = {
  question: PublicPaper["questions"][number];
  title: string;
  section: string;
  exam: number;
  end: number;
  now: number;
  index: number;
  count: number;
  select: (i: number) => void;
  drafts: Map<string, string>;
  submitted: (status: string) => void;
};
export default function LiveWorkspace({
  paper,
  section,
  exam,
  now,
}: {
  paper: PublicPaper;
  section: string;
  exam: number;
  now: number;
}) {
  const [index, select] = useState(0);
  const [drafts] = useState(() => new Map<string, string>());
  const [questions, setQuestions] = useState(paper.questions);

  const q = questions[index];
  function submitted(last: string) {
    setQuestions((rows) =>
      rows.map((row) => (row.id === q.id ? { ...row, last } : row)),
    );
  }
  if (!q.languages.length)
    return (
      <main>
        <p>ยังไม่มีภาษาที่รองรับสำหรับข้อนี้</p>
        <Link href="/home">กลับวิชา</Link>
        {questions.map((item, i) => (
          <button key={item.id} onClick={() => select(i)}>
            {item.title}
          </button>
        ))}
      </main>
    );
  return (
    <ExamWorkspace
      key={q.id}
      points={q.points}
      live={{
        question: q,
        index,
        select,
        count: questions.length,
        section,
        exam,
        now,
        end: paper.end,
        title: paper.title,
        drafts,
        submitted,
      }}
    />
  );
}
