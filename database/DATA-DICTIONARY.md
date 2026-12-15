# พจนานุกรมข้อมูล IPASS

อัปเดตวันที่ 15 ธันวาคม 2026 อ้างอิงโครงสร้างฐานข้อมูลฉบับปัจจุบันใน `schema.sql` จำนวน **15 ตาราง รวม 114 ฟิลด์** (เพิ่มระบบรายวิชา `courses`, `user_courses` และระบบอนุมัติรอบสอบ `exams.is_approved`)

PK ระบุแถวโดยไม่ซ้ำกัน ส่วน FK ชี้ไปยังฟิลด์ในอีกตารางหนึ่ง คอลัมน์ NULL บอกว่าเก็บค่าว่างแบบ SQL NULL ได้หรือไม่ เครื่องหมาย — หมายถึงไม่ได้กำหนดค่าเริ่มต้นหรือคีย์ไว้

## 1. roles — บทบาท

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `role_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสบทบาท |
| `role_name` | VARCHAR(30) | ไม่ได้ | — | UNIQUE | ชื่อบทบาท |
| `description` | TEXT | ได้ | — | — | คำอธิบาย |

## 2. languages — ภาษาโปรแกรม

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `language_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสภาษา |
| `language_code` | VARCHAR(30) | ไม่ได้ | — | UNIQUE | รหัสที่ระบบใช้เรียกภาษา |
| `display_name` | VARCHAR(50) | ไม่ได้ | — | — | ชื่อที่แสดง |
| `version` | VARCHAR(30) | ได้ | — | — | เวอร์ชัน |
| `is_active` | BOOLEAN | ไม่ได้ | true | — | เปิดใช้งาน |

## 3. users — บัญชีผู้ใช้

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `user_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสบัญชี |
| `role_id` | INTEGER | ไม่ได้ | — | FK → `roles.role_id` | บทบาทของผู้ใช้ |
| `student_no` | VARCHAR(20) | ได้ | — | UNIQUE | รหัสนิสิต |
| `email` | VARCHAR(100) | ไม่ได้ | — | UNIQUE | อีเมล |
| `password_hash` | VARCHAR(255) | ได้ | — | — | ค่าแฮชของรหัสผ่าน |
| `google_sub` | VARCHAR(100) | ได้ | — | UNIQUE | ตัวระบุบัญชีจาก Google |
| `fullname` | VARCHAR(150) | ไม่ได้ | — | — | ชื่อและนามสกุล |
| `status` | VARCHAR(20) | ไม่ได้ | 'ACTIVE' | — | สถานะบัญชี |
| `last_login_at` | TIMESTAMP | ได้ | — | — | เข้าใช้ครั้งล่าสุด |
| `created_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่สร้าง |
| `updated_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่แก้ไขล่าสุด |

`status` รับค่า 'ACTIVE', 'SUSPENDED'

## 4. courses — รายวิชา

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `course_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรายวิชา |
| `instructor_id` | INTEGER | ไม่ได้ | — | FK → `users.user_id` | บัญชีอาจารย์ผู้สร้างรายวิชา |
| `course_code` | VARCHAR(20) | ไม่ได้ | — | — | รหัสวิชาตามหลักสูตร |
| `course_name` | VARCHAR(150) | ไม่ได้ | — | — | ชื่อรายวิชา |
| `semester` | VARCHAR(20) | ไม่ได้ | — | — | ภาคการศึกษา |
| `created_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่สร้าง |

## 5. user_courses — สมาชิกในรายวิชา

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `user_course_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรายการลงทะเบียน |
| `user_id` | INTEGER | ไม่ได้ | — | FK → `users.user_id` | บัญชีผู้ใช้/นิสิต |
| `course_id` | INTEGER | ไม่ได้ | — | FK → `courses.course_id` | รายวิชา |
| `enrolled_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่เพิ่มเข้าสู่รายวิชา |

คู่ค่า `user_id, course_id` ต้องไม่ซ้ำกัน

## 6. exams — รอบสอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `exam_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรอบสอบ |
| `course_id` | INTEGER | ไม่ได้ | — | FK → `courses.course_id` | รายวิชาที่จัดสอบ |
| `instructor_id` | INTEGER | ไม่ได้ | — | FK → `users.user_id` | บัญชีอาจารย์ผู้สร้าง |
| `title` | VARCHAR(200) | ไม่ได้ | — | — | ชื่อรอบสอบ |
| `description` | TEXT | ได้ | — | — | รายละเอียด |
| `is_public` | BOOLEAN | ไม่ได้ | false | — | เปิดให้สอบทั่วไป |
| `is_approved` | BOOLEAN | ไม่ได้ | false | — | อนุมัติเผยแพร่ให้นิสิตมองเห็น |
| `room_code` | VARCHAR(50) | ได้ | — | — | รหัสห้อง |
| `opens_at` | TIMESTAMP | ไม่ได้ | — | — | เวลาเปิด |
| `closes_at` | TIMESTAMP | ไม่ได้ | — | — | เวลาปิด |
| `allow_review` | BOOLEAN | ไม่ได้ | false | — | อนุญาตให้ทบทวน |
| `leaderboard_enabled` | BOOLEAN | ไม่ได้ | true | — | เปิดตารางอันดับ |
| `status` | VARCHAR(20) | ไม่ได้ | 'DRAFT' | — | สถานะรอบสอบ |
| `created_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่สร้าง |
| `updated_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่แก้ไขล่าสุด |

`status` รับค่า 'DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED'

## 7. exam_whitelists — รายชื่อผู้มีสิทธิ์สอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `whitelist_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรายการ |
| `exam_id` | INTEGER | ไม่ได้ | — | FK → `exams.exam_id` | รอบสอบ |
| `student_id` | INTEGER | ได้ | — | FK → `users.user_id` | บัญชีนิสิตเมื่อผูกแล้ว |
| `student_email` | VARCHAR(100) | ไม่ได้ | — | — | อีเมลผู้มีสิทธิ์ |
| `added_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่เพิ่ม |

คู่ค่า `exam_id, student_email` ต้องไม่ซ้ำกัน

## 8. problems — คลังโจทย์

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `problem_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสภายใน |
| `instructor_id` | INTEGER | ไม่ได้ | — | FK → `users.user_id` | บัญชีอาจารย์ผู้สร้าง |
| `reference_language_id` | INTEGER | ไม่ได้ | — | FK → `languages.language_id` | ภาษาของเฉลย |
| `problem_code` | VARCHAR(50) | ไม่ได้ | — | UNIQUE | รหัสโจทย์ |
| `title` | VARCHAR(200) | ไม่ได้ | — | — | ชื่อโจทย์ |
| `category` | VARCHAR(100) | ได้ | — | — | หมวดหมู่ |
| `statement` | TEXT | ไม่ได้ | — | — | เนื้อหาโจทย์ |
| `input_description` | TEXT | ได้ | — | — | รูปแบบข้อมูลเข้า |
| `output_description` | TEXT | ได้ | — | — | รูปแบบผลลัพธ์ |
| `max_score` | FLOAT | ไม่ได้ | 100.0 | — | คะแนนเต็มของโจทย์ |
| `time_limit_sec` | FLOAT | ไม่ได้ | 1.0 | — | เวลาสูงสุด (วินาที) |
| `memory_limit_mb` | INTEGER | ไม่ได้ | 256 | — | หน่วยความจำสูงสุด (MB) |
| `library_constraint_mode` | VARCHAR(30) | ไม่ได้ | 'UNRESTRICTED' | — | ข้อจำกัดไลบรารี |
| `semantic_threshold` | FLOAT | ไม่ได้ | 95.0 | — | เกณฑ์ความคล้ายทางความหมาย |
| `reference_solution` | TEXT | ได้ | — | — | เฉลยอ้างอิง |
| `created_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่สร้าง |
| `updated_at` | TIMESTAMP | ไม่ได้ | now() | — | วันที่แก้ไขล่าสุด |

`library_constraint_mode` รับค่า 'UNRESTRICTED', 'NO_LIBRARY', 'STANDARD_ONLY'

## 9. problem_languages — ภาษาที่อนุญาต

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `problem_lang_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรายการ |
| `problem_id` | INTEGER | ไม่ได้ | — | FK → `problems.problem_id` | โจทย์ |
| `language_id` | INTEGER | ไม่ได้ | — | FK → `languages.language_id` | ภาษาที่ใช้ได้ |

คู่ค่า `problem_id, language_id` ต้องไม่ซ้ำกัน

## 10. problem_libraries — กฎไลบรารี

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `problem_lib_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสรายการ |
| `problem_id` | INTEGER | ไม่ได้ | — | FK → `problems.problem_id` | โจทย์ |
| `library_name` | VARCHAR(100) | ไม่ได้ | — | — | ชื่อไลบรารี |
| `rule_type` | VARCHAR(20) | ไม่ได้ | 'FORBIDDEN' | — | อนุญาตหรือห้าม |

`rule_type` รับค่า 'ALLOWED', 'FORBIDDEN'

## 11. exam_problems — ข้อในรอบสอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `exam_problem_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสข้อในรอบสอบ |
| `exam_id` | INTEGER | ไม่ได้ | — | FK → `exams.exam_id` | รอบสอบ |
| `problem_id` | INTEGER | ไม่ได้ | — | FK → `problems.problem_id` | โจทย์จากคลัง |
| `assigned_score` | FLOAT | ไม่ได้ | 100.0 | — | คะแนนเต็มในรอบนี้ |
| `order_no` | INTEGER | ไม่ได้ | 1 | — | ลำดับข้อ |

คู่ค่า `exam_id, problem_id` ต้องไม่ซ้ำกัน

## 12. test_cases — กรณีทดสอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `test_case_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสกรณีทดสอบ |
| `problem_id` | INTEGER | ไม่ได้ | — | FK → `problems.problem_id` | โจทย์ |
| `input_data` | TEXT | ไม่ได้ | — | — | ข้อมูลเข้า |
| `expected_output` | TEXT | ไม่ได้ | — | — | ผลลัพธ์ที่คาดหวัง |
| `is_public` | BOOLEAN | ไม่ได้ | false | — | เปิดเผยกรณีทดสอบ |
| `score_weight` | FLOAT | ไม่ได้ | 1.0 | — | น้ำหนักคะแนน |
| `order_no` | INTEGER | ไม่ได้ | 1 | — | ลำดับ |

## 13. submissions — การส่งคำตอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `submission_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสการส่ง |
| `exam_problem_id` | INTEGER | ไม่ได้ | — | FK → `exam_problems.exam_problem_id` | ข้อในรอบสอบ |
| `student_id` | INTEGER | ไม่ได้ | — | FK → `users.user_id` | บัญชีผู้ส่ง |
| `language_id` | INTEGER | ไม่ได้ | — | FK → `languages.language_id` | ภาษาที่ส่ง |
| `attempt_no` | INTEGER | ไม่ได้ | 1 | — | ครั้งที่ส่ง |
| `source_code` | TEXT | ไม่ได้ | — | — | โค้ดที่ส่ง |
| `status` | VARCHAR(20) | ไม่ได้ | 'PENDING' | — | สถานะการตรวจ |
| `passed_cases` | INTEGER | ไม่ได้ | 0 | — | จำนวนกรณีที่ผ่าน |
| `total_cases` | INTEGER | ไม่ได้ | 0 | — | จำนวนกรณีทั้งหมด |
| `runtime_ms` | INTEGER | ได้ | — | — | เวลารัน (มิลลิวินาที) |
| `memory_kb` | INTEGER | ได้ | — | — | หน่วยความจำ (KB) |
| `error_message` | TEXT | ได้ | — | — | ข้อความผิดพลาด |
| `submitted_at` | TIMESTAMP | ไม่ได้ | now() | — | เวลาส่ง |

`status` รับค่า 'PENDING', 'AC', 'WA', 'RE', 'CE', 'TLE'

## 14. submission_test_results — ผลรายกรณีทดสอบ

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `sub_test_result_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสผลทดสอบ |
| `submission_id` | INTEGER | ไม่ได้ | — | FK → `submissions.submission_id` | การส่งคำตอบ |
| `test_case_id` | INTEGER | ไม่ได้ | — | FK → `test_cases.test_case_id` | กรณีทดสอบ |
| `actual_output` | TEXT | ได้ | — | — | ผลที่รันได้ |
| `is_passed` | BOOLEAN | ไม่ได้ | false | — | ผ่านหรือไม่ |
| `runtime_ms` | INTEGER | ได้ | — | — | เวลารัน (มิลลิวินาที) |

คู่ค่า `submission_id, test_case_id` ต้องไม่ซ้ำกัน

## 15. evaluation_results — ผลประเมิน

| ฟิลด์ | ชนิด | NULL ได้ | ค่าเริ่มต้น | คีย์ | ความหมาย |
|---|---|---|---|---|---|
| `evaluation_id` | SERIAL | ไม่ได้ | เลขอัตโนมัติ | PK | รหัสผลประเมิน |
| `submission_id` | INTEGER | ไม่ได้ | — | FK → `submissions.submission_id`, UNIQUE | การส่งคำตอบ |
| `evaluation_method` | VARCHAR(30) | ไม่ได้ | — | — | วิธีประเมิน |
| `semantic_similarity` | FLOAT | ได้ | — | — | ความคล้ายทางความหมาย |
| `library_compliant` | BOOLEAN | ไม่ได้ | true | — | ทำตามกฎไลบรารี |
| `logic_similarity` | FLOAT | ได้ | — | — | ความคล้ายด้านตรรกะ |
| `code_quality_score` | FLOAT | ได้ | — | — | คะแนนคุณภาพโค้ด |
| `final_score` | FLOAT | ไม่ได้ | 0.0 | — | คะแนนสุดท้าย |
| `ai_feedback` | TEXT | ได้ | — | — | ข้อเสนอแนะจาก AI |
| `evaluated_at` | TIMESTAMP | ไม่ได้ | now() | — | เวลาประเมิน |

`evaluation_method` รับค่า 'EXACT_MATCH', 'LLM_SEMANTIC', 'FAILED'