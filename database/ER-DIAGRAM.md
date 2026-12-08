# ER Diagram ฐานข้อมูล IPASS

แผนภาพนี้สรุปความสัมพันธ์ตาม schema PostgreSQL ฉบับร่างใน `schema.sql` โดยข้อความบนเส้นเชื่อมอธิบายหน้าที่ของความสัมพันธ์เป็นภาษาไทย

## ERD รวมทุกตาราง

```mermaid
erDiagram
    APP_USERS ||--o{ USER_ROLES : "ได้รับการกำหนดบทบาท"
    ROLES ||--o{ USER_ROLES : "ถูกนำไปกำหนดให้ผู้ใช้"
    APP_USERS ||--o{ USER_ROLES : "เป็นผู้กำหนดบทบาทให้"

    COURSES ||--|{ COURSE_SECTIONS : "แบ่งออกเป็นกลุ่มเรียน"
    COURSE_SECTIONS ||--o{ SECTION_TEACHERS : "มีผู้สอนที่ได้รับมอบหมาย"
    APP_USERS ||--o{ SECTION_TEACHERS : "ได้รับมอบหมายให้สอน"

    COURSE_SECTIONS ||--o{ ENROLLMENTS : "มีรายการลงทะเบียนเรียน"
    APP_USERS ||--o{ ENROLLMENTS : "ลงทะเบียนเรียนในกลุ่ม"
    APP_USERS ||--o{ AUDIT_EVENTS : "เป็นผู้ดำเนินการ"

    APP_USERS ||--o{ PROBLEMS : "เป็นผู้สร้างโจทย์"
    PROBLEMS ||--|{ PROBLEM_VERSIONS : "มีเวอร์ชันโจทย์"
    PROBLEM_VERSIONS ||--o{ PROBLEM_VERSION_LANGUAGES : "รองรับภาษาและ runtime"
    PROBLEM_VERSIONS ||--o{ PROBLEM_ALLOWED_LIBRARIES : "กำหนดไลบรารีที่อนุญาต"
    PROBLEM_VERSIONS ||--|{ TEST_CASES : "มีชุดข้อมูลทดสอบ"

    APP_USERS ||--o{ EXAMS : "เป็นผู้สร้างการสอบ"
    EXAMS ||--o{ EXAM_SECTIONS : "กำหนดกลุ่มเรียนที่เข้าสอบ"
    COURSE_SECTIONS ||--o{ EXAM_SECTIONS : "ถูกกำหนดให้เข้าสอบ"
    EXAMS ||--o{ EXAM_PARTICIPANTS : "ระบุรายชื่อผู้มีสิทธิ์สอบ"
    APP_USERS ||--o{ EXAM_PARTICIPANTS : "มีสิทธิ์เข้าสอบ"
    EXAMS ||--|{ EXAM_PROBLEMS : "ประกอบด้วยโจทย์สอบ"
    PROBLEM_VERSIONS ||--o{ EXAM_PROBLEMS : "ถูกเลือกใช้ในการสอบ"

    EXAM_PARTICIPANTS ||--o{ SUBMISSIONS : "ส่งคำตอบ"
    EXAM_PROBLEMS ||--o{ SUBMISSIONS : "ได้รับคำตอบสำหรับโจทย์"
    SUBMISSIONS ||--o{ SUBMISSION_TEST_RESULTS : "มีผลตรวจรายชุดทดสอบ"
    TEST_CASES ||--o{ SUBMISSION_TEST_RESULTS : "ใช้ตรวจคำตอบ"
    SUBMISSIONS ||--o| SUBMISSION_ASSESSMENTS : "ได้รับการประเมินคุณภาพ"

    EXAM_PARTICIPANTS ||--o{ EXAM_PROBLEM_RESULTS : "ได้รับผลคะแนนรายโจทย์"
    EXAM_PROBLEMS ||--o{ EXAM_PROBLEM_RESULTS : "มีการบันทึกคะแนน"
    SUBMISSIONS ||--o| EXAM_PROBLEM_RESULTS : "เป็นคำตอบที่เลือกมาคิดคะแนน"
```

คำบนเส้นให้อ่านเป็นประโยคระหว่างตาราง เช่น `APP_USERS` **ส่งคำตอบ** ไปยัง `SUBMISSIONS` และ `TEST_CASES` **ใช้ตรวจคำตอบ** ที่อยู่ใน `SUBMISSION_TEST_RESULTS` ส่วนสัญลักษณ์ปลายเส้นยังคงบอกจำนวนและการมี/ไม่มีความสัมพันธ์ตาม Crow's Foot เหมือนเดิม

## Notes

- `exam_participants` is the final eligibility roster for a particular exam. It can be populated from one or more course sections and adjusted by the teacher.
- `exam_problems.problem_version_id` pins the exact problem version and its test cases used by that exam.
- Hidden test inputs and expected outputs are stored in `test_cases`; student-facing APIs must return only public test cases and must never expose hidden expected outputs.
- `submission_assessments` stores LLM evidence and rubric output. The backend remains responsible for validating that output and calculating final scores.
- The schema does not decide submission attempt limits, which attempt counts, or the final grade release policy. Those need product decisions before production migrations.
