export type ExamKind = "exam" | "practice";
export type CourseAccent = "orange" | "blue" | "teal";

export type CourseExam = {
  id: string;
  kind: ExamKind;
  tag: string;
  code: string;
  title: string;
  description: string;
  date: string;
  time: string;
  duration: string;
  dateValue: number;
};

export type Course = {
  sectionId: string;
  courseCode: string;
  title: string;
  description: string;
  sectionCode: string;
  academicYear: string;
  semester: string;
  teacher: string;
  accent: CourseAccent;
  exams: CourseExam[];
};
