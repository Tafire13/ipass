"use client";

import { useState } from "react";
import Link from "next/link";
import type { PublicPaper } from "../../lib/live-exam";
import ExamWorkspace from "./workspace";

export type Live = {
  question: PublicPaper["questions"][number];
  title: string;
  section: string;
  exam: number;
  end: number;
  now: number;
  index: number;
  count: number;
  select: (questionIndex: number) => void;
  drafts: Map<string, string>;
  submitted: (status: string) => void;
};

type LiveWorkspaceProps = {
  paper: PublicPaper;
  section: string;
  exam: number;
  now: number;
};

export default function LiveWorkspace({
  paper,
  section,
  exam,
  now,
}: LiveWorkspaceProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [drafts] = useState(() => new Map<string, string>());
  const [questions, setQuestions] = useState(paper.questions);

  const currentQuestion = questions[currentIndex];

  function markQuestionSubmitted(lastStatus: string) {
    setQuestions((previousQuestions) =>
      previousQuestions.map((item) =>
        item.id === currentQuestion.id ? { ...item, last: lastStatus } : item,
      ),
    );
  }

  if (currentQuestion.languages.length === 0) {
    return (
      <main>
        <p>ยังไม่มีภาษาที่รองรับสำหรับข้อนี้</p>
        <Link href="/home">กลับวิชา</Link>
        {questions.map((item, questionIndex) => (
          <button
            key={item.id}
            onClick={() => setCurrentIndex(questionIndex)}
          >
            {item.title}
          </button>
        ))}
      </main>
    );
  }

  return (
    <ExamWorkspace
      key={currentQuestion.id}
      points={currentQuestion.points}
      live={{
        question: currentQuestion,
        index: currentIndex,
        select: setCurrentIndex,
        count: questions.length,
        section,
        exam,
        now,
        end: paper.end,
        title: paper.title,
        drafts,
        submitted: markQuestionSubmitted,
      }}
    />
  );
}
