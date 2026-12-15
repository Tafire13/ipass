# ER Diagram ฐานข้อมูล IPASS (ฉบับปัจจุบัน)

แผนภาพนี้สรุปความสัมพันธ์ตามสคีมา PostgreSQL ใน `schema.sql` ฉบับปัจจุบัน (โครงสร้าง **15 ตาราง** หรือ **12 Entities + 19 Relationships** ในรูปแบบ ERDPlus) โดยข้อความบนเส้นเชื่อมอธิบายหน้าที่ของความสัมพันธ์เป็นภาษาไทย

## ERD รวมทุกตาราง (15 ตาราง)

```mermaid
erDiagram
    ROLES ||--o{ USERS : "ถูกกำหนดให้ผู้ใช้งาน (assigned_to)"
    USERS ||--o{ COURSES : "เป็นผู้สร้างรายวิชา (creates_course)"
    USERS ||--o{ USER_COURSES : "เป็นสมาชิกในรายวิชา (user_courses)"
    COURSES ||--o{ USER_COURSES : "มีสมาชิกในรายวิชา (user_courses)"

    COURSES ||--o{ EXAMS : "จัดรอบการสอบ (holds)"
    USERS ||--o{ EXAMS : "เป็นผู้สร้างรอบการสอบ (creates_exam)"
    EXAMS ||--o{ EXAM_WHITELISTS : "ระบุรายชื่อผู้มีสิทธิ์สอบ (restricts_access)"
    USERS |o--o{ EXAM_WHITELISTS : "มีสิทธิ์เข้าสอบเฉพาะบุคคล (whitelisted_in)"

    USERS ||--o{ PROBLEMS : "เป็นผู้สร้างโจทย์ (authors)"
    LANGUAGES ||--o{ PROBLEMS : "ถูกใช้เขียนโค้ดเฉลย (reference_lang)"
    PROBLEMS ||--o{ PROBLEM_LANGUAGES : "อนุญาตภาษาโปรแกรม (problem_languages)"
    LANGUAGES ||--o{ PROBLEM_LANGUAGES : "รองรับในโจทย์ (problem_languages)"
    PROBLEMS ||--o{ PROBLEM_LIBRARIES : "กำหนดเงื่อนไขไลบรารี (defines_lib_rules)"

    EXAMS ||--o{ EXAM_PROBLEMS : "ประกอบด้วยโจทย์สอบ (contains)"
    PROBLEMS ||--o{ EXAM_PROBLEMS : "ถูกเลือกใช้ในการสอบ (assigned_to_exam)"
    PROBLEMS ||--o{ TEST_CASES : "มีชุดข้อมูลทดสอบ (has_tests)"

    EXAM_PROBLEMS ||--o{ SUBMISSIONS : "ได้รับคำตอบสำหรับโจทย์ (receives)"
    USERS ||--o{ SUBMISSIONS : "ส่งคำตอบ (submits)"
    LANGUAGES ||--o{ SUBMISSIONS : "ถูกใช้เขียนส่งคำตอบ (written_in)"

    SUBMISSIONS ||--o{ SUBMISSION_TEST_RESULTS : "มีผลตรวจรายชุดทดสอบ (submission_test_results)"
    TEST_CASES ||--o{ SUBMISSION_TEST_RESULTS : "ใช้ตรวจคำตอบ (submission_test_results)"
    SUBMISSIONS ||--o| EVALUATION_RESULTS : "ได้รับการประเมินเชิงลึกจาก AI (analyzed_by_ai)"
```