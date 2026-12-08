// Mock classroom data only. Replace these lookups with enrollment and exam
// queries against PostgreSQL before production use. Do not expose join codes
// to the client; validation lives in the join route handler.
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
  action: string;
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

const BASE_ENROLLED_SECTION_IDS = ["cpe201-sec1", "cpe101-lab2"];

const COURSES: Course[] = [
  {
    sectionId: "cpe201-sec1",
    courseCode: "CPE 201",
    title: "การเขียนโปรแกรมคอมพิวเตอร์",
    description: "พื้นฐานการเขียนโปรแกรมด้วยภาษา Python การออกแบบอัลกอริทึม และการแก้ปัญหาด้วยโค้ด",
    sectionCode: "Sec 1",
    academicYear: "2569",
    semester: "1",
    teacher: "อ.ดร.สมชาย ใจดี",
    accent: "orange",
    exams: [
      {
        id: "cpe201-midterm",
        kind: "exam",
        tag: "Midterm",
        code: "CPE 201",
        title: "Midterm Programming 2569",
        description: "การสอบกลางภาค รายวิชาการเขียนโปรแกรมคอมพิวเตอร์",
        date: "20 ก.ค. 2569",
        time: "09:00 – 12:00",
        duration: "180 นาที",
        dateValue: 20260720,
        action: "เข้าสอบ",
      },
      {
        id: "cpe201-array-practice",
        kind: "practice",
        tag: "Practice",
        code: "CPE 201",
        title: "Array Practice Session",
        description: "แบบฝึกหัดเรื่องอาเรย์สำหรับทบทวนก่อนสอบ",
        date: "22 ก.ค. 2569",
        time: "13:00 – 15:00",
        duration: "120 นาที",
        dateValue: 20260722,
        action: "เริ่มฝึก",
      },
    ],
  },
  {
    sectionId: "cpe101-lab2",
    courseCode: "CPE 101",
    title: "ปฏิบัติการการเขียนโปรแกรม",
    description: "แบบฝึกหัดในห้องปฏิบัติการ การทดสอบโปรแกรม และทักษะการดีบักโค้ด",
    sectionCode: "Lab 2",
    academicYear: "2569",
    semester: "1",
    teacher: "อ.พิมพ์ชนก วรรณศิลป์",
    accent: "blue",
    exams: [],
  },
  {
    sectionId: "cpe301-sec1",
    courseCode: "CPE 301",
    title: "โครงสร้างข้อมูลและอัลกอริทึม",
    description: "สแตก คิว ลิงก์ลิสต์ ต้นไม้ และการวิเคราะห์ความซับซ้อนของอัลกอริทึม",
    sectionCode: "Sec 1",
    academicYear: "2569",
    semester: "1",
    teacher: "ผศ.ดร.ณัฐพงษ์ ศรีสุข",
    accent: "teal",
    exams: [
      {
        id: "cpe301-midterm",
        kind: "exam",
        tag: "Midterm",
        code: "CPE 301",
        title: "Midterm Programming 2569",
        description: "การสอบกลางภาค รายวิชาโครงสร้างข้อมูลและอัลกอริทึม",
        date: "24 ก.ค. 2569",
        time: "09:00 – 12:00",
        duration: "180 นาที",
        dateValue: 20260724,
        action: "เข้าสอบ",
      },
    ],
  },
];

export function getCoursesForStudent(extraSectionIds: string[]): Course[] {
  const sectionIds = new Set([...BASE_ENROLLED_SECTION_IDS, ...extraSectionIds]);
  return COURSES.filter((course) => sectionIds.has(course.sectionId));
}

export function getCourseForStudent(sectionId: string, extraSectionIds: string[]): Course | undefined {
  const allowed = getCoursesForStudent(extraSectionIds);
  return allowed.find((course) => course.sectionId === sectionId);
}

export function getCourseBySectionId(sectionId: string): Course | undefined {
  return COURSES.find((course) => course.sectionId === sectionId);
}
