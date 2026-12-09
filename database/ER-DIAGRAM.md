# ER Diagram ฐานข้อมูล IPASS

แผนภาพนี้สรุปความสัมพันธ์ตาม schema PostgreSQL ใน `schema.sql` (โครงสร้าง 13 ตาราง 18 ความสัมพันธ์) โดยข้อความบนเส้นเชื่อมอธิบายหน้าที่ของความสัมพันธ์เป็นภาษาไทย

## ERD รวมทุกตาราง

```mermaid
erDiagram
    ROLES ||--o{ USERS : "ถูกกำหนดให้ผู้ใช้งาน"
    USERS ||--o{ EXAMS : "เป็นผู้สร้างรอบการสอบ"
    USERS ||--o{ PROBLEMS : "เป็นผู้สร้างโจทย์"

    EXAMS ||--o{ EXAM_WHITELISTS : "ระบุรายชื่อผู้มีสิทธิ์สอบ"
    USERS |o--o{ EXAM_WHITELISTS : "มีสิทธิ์เข้าสอบ"

    LANGUAGES ||--o{ PROBLEMS : "ถูกใช้เขียนโค้ดเฉลย"
    PROBLEMS ||--o{ PROBLEM_LANGUAGES : "อนุญาตภาษาโปรแกรม"
    LANGUAGES ||--o{ PROBLEM_LANGUAGES : "รองรับในโจทย์"
    PROBLEMS ||--o{ PROBLEM_LIBRARIES : "กำหนดเงื่อนไขไลบรารี"

    EXAMS ||--o{ EXAM_PROBLEMS : "ประกอบด้วยโจทย์สอบ"
    PROBLEMS ||--o{ EXAM_PROBLEMS : "ถูกเลือกใช้ในการสอบ"
    PROBLEMS ||--o{ TEST_CASES : "มีชุดข้อมูลทดสอบ"

    EXAM_PROBLEMS ||--o{ SUBMISSIONS : "ได้รับคำตอบสำหรับโจทย์"
    USERS ||--o{ SUBMISSIONS : "ส่งคำตอบ"
    LANGUAGES ||--o{ SUBMISSIONS : "ถูกใช้เขียนส่งคำตอบ"

    SUBMISSIONS ||--o{ SUBMISSION_TEST_RESULTS : "มีผลตรวจรายชุดทดสอบ"
    TEST_CASES ||--o{ SUBMISSION_TEST_RESULTS : "ใช้ตรวจคำตอบ"
    SUBMISSIONS ||--o| EVALUATION_RESULTS : "ได้รับการประเมินเชิงลึกจาก AI"