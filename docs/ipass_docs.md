# เอกสารสรุปโครงการและข้อกำหนดระบบ (System Specification & ER Documentation)
## โครงการ: ระบบจัดสอบและประเมินผลการเขียนโปรแกรมอัตโนมัติอัจฉริยะ (IPASS)

> **หมายเหตุสำหรับการใช้งานเอกสาร:** เอกสารฉบับนี้รวบรวมภาพรวมโครงการ ขอบเขตความสามารถ (Feature Specifications) เส้นทางผู้ใช้งาน (User Journeys) และโครงสร้างฐานข้อมูลฉบับสมบูรณ์ของระบบ **IPASS** (12 Entities / 19 Relationships ใน ERDPlus หรือ 15 ตารางใน PostgreSQL) เพื่อใช้ในการพัฒนาระบบ เขียนรายงาน และอ้างอิงร่วมกับไฟล์ `schema.sql`

---

## 1. ภาพรวมและขอบเขตของโครงการ (Project Overview & Scope)

### 1.1 ข้อมูลพื้นฐานของระบบ
* **ชื่อระบบ:** IPASS (Intelligent Programming Assessment & Sandbox System)
* **วัตถุประสงค์หลัก:** พัฒนาแพลตฟอร์มสำหรับการจัดสอบเขียนโปรแกรมออนไลน์และตรวจประเมินผลโค้ดอัตโนมัติสำหรับสถาบันการศึกษา (อ้างอิงบริบทการเรียนการสอนและบัญชีผู้ใช้ของมหาวิทยาลัยมหาสารคาม `@msu.ac.th`)
* **จุดเด่นสำคัญของระบบ:**
  1. **การจัดการเรียนการสอนแบบรายวิชา (Course-Centric Exam Management):** อาจารย์สร้างรายวิชา (`courses`) เพิ่มรายชื่อผู้เรียนเข้าสู่รายวิชา (`user_courses`) สร้างรอบสอบภายใต้รายวิชา และควบคุมการเผยแพร่ด้วยการกดอนุมัติ (`is_approved`) ก่อนเปิดให้ผู้เรียนในรายวิชานั้นมองเห็นและเข้าสอบ
  2. **สภาพแวดล้อมการรันโค้ดที่ปลอดภัย (Isolated Docker Sandbox):** แยกการคอมไพล์และประมวลผลโค้ดของผู้เข้าสอบออกจากเซิร์ฟเวอร์หลัก พร้อมจำกัดเวลา (Time Limit) หน่วยความจำ (Memory Limit) และตัดการเชื่อมต่อเครือข่าย
  3. **การตรวจประเมินผลแบบผสมผสาน (Hybrid Evaluation: Exact Match + Local LLM):**
     * **ด่านที่ 1 (Exact Match):** ตรวจสอบผลลัพธ์ (Output) จากการรันเทียบกับ Test Cases ทั้งแบบเปิดเผย (Public) และแบบซ่อน (Hidden)
     * **ด่านที่ 2 (AI Semantic & Logic Evaluation):** ใช้ Local LLM (**DeepSeek** รันผ่าน **Ollama**) ร่วมกับโค้ดเฉลยต้นแบบ (`reference_solution`) เพื่อประเมินความเหมือนเชิงความหมาย (`semantic_similarity`) กรณีผลลัพธ์ต่างกันเพียงช่องว่างหรือรูปแบบการขึ้นบรรทัดใหม่ รวมถึงตรวจเงื่อนไขการใช้ Library ความสอดคล้องของตรรกะ และสร้างข้อเสนอแนะเชิงลึก (`ai_feedback`)

### 1.2 Tech Stack และสถาปัตยกรรมระบบ
* **Frontend:** Next.js (React, TypeScript, Tailwind CSS) พร้อมหน้าจอทำข้อสอบแบบ Split-Screen และ Code Editor
* **Backend API:** FastAPI (Python) จัดการ Business Logic, Authentication, RBAC และคิวงานตรวจข้อสอบแบบ Asynchronous
* **Database:** PostgreSQL (รองรับ Supabase และ Self-hosted PostgreSQL)
* **Execution Engine:** Docker Engine (Sandbox Containers สำหรับภาษา Python, C, C++, Java ฯลฯ)
* **AI Evaluation Engine:** Ollama + DeepSeek LLM (Local Inference เพื่อความเป็นส่วนตัวของข้อสอบและไม่มีค่าใช้จ่าย API ภายนอก)
* **Authentication:** ระบบบัญชีภายใน (Email `@msu.ac.th` + รหัสผ่านเข้ารหัสด้วย `bcrypt`) และ Google OAuth 2.0 SSO (จำกัดโดเมน `@msu.ac.th`)

### 1.3 บทบาทผู้ใช้งานในระบบ (User Roles & RBAC)
ระบบแบ่งสิทธิ์ออกเป็น **3 บทบาทหลัก** (เก็บในตาราง `roles` โดยผู้ใช้ 1 คนมี 1 บทบาทหลัก):
1. **`SUPER_ADMIN` (ผู้ดูแลระบบสูงสุด):** จัดการบัญชีผู้ใช้ทั้งหมด ปรับเปลี่ยนบทบาท ระงับ/ปลดระงับบัญชี และตรวจสอบสถานะทรัพยากรของ Docker Sandbox และคิวประมวลผลของ Ollama/DeepSeek
2. **`INSTRUCTOR` (อาจารย์ผู้สอน):** สร้างและจัดการรายวิชา เพิ่มผู้เรียนเข้าสู่รายวิชา สร้างโจทย์และชุดทดสอบในคลังข้อสอบ สร้างและอนุมัติรอบสอบ ดูสถิติผลสอบ และส่งออกคะแนน
3. **`STUDENT` (ผู้สอบ / นิสิต):** เข้าดูรายวิชาและรอบสอบที่ได้รับอนุมัติ ทำข้อสอบ รันทดสอบโค้ด ส่งคำตอบ ดูผลตรวจ คำอธิบายจาก AI และอันดับคะแนน

---

## 2. ข้อกำหนดความสามารถของระบบ (Feature Specifications)

### 2.1 ระบบยืนยันตัวตนและการจัดการบัญชี (Authentication & Account Management)
* **การสมัครสมาชิก:** ลงทะเบียนด้วยรหัสนิสิต (`student_no`), ชื่อ-นามสกุล (`fullname`), อีเมล `@msu.ac.th` และรหัสผ่าน (เข้ารหัสด้วย `bcrypt`) โดยกำหนดบทบาทเริ่มต้นเป็น `STUDENT` และสถานะ `ACTIVE`
* **การเข้าสู่ระบบ:** รองรับ Email + Password และ Google OAuth 2.0 (`google_sub`) ตรวจสอบโดเมน `@msu.ac.th` และสถานะบัญชี (`ACTIVE` เท่านั้น) พร้อมอัปเดต `last_login_at` และผูก `student_id` เข้ากับ `exam_whitelists` อัตโนมัติหากอาจารย์เพิ่มอีเมลไว้ล่วงหน้า

### 2.2 ระบบรายวิชาและการควบคุมการเข้าถึงรอบสอบ (Course & Exam Visibility Management)
* **การจัดการรายวิชา (`courses`):** อาจารย์สร้างรายวิชาโดยระบุรหัสวิชา ชื่อรายวิชา และภาคการศึกษา พร้อมเพิ่ม/ลบสมาชิกเข้าสู่รายวิชาผ่าน `user_courses`
* **การจัดการรอบสอบ (`exams`):** สร้างรอบสอบภายใต้รายวิชา กำหนดเวลาเปิด-ปิด (`opens_at`, `closes_at`), รหัสห้องสอบ (`room_code`), สิทธิ์การทบทวนผล (`allow_review`) และการแสดงตารางอันดับ (`leaderboard_enabled`)
* **ระบบอนุมัติรอบสอบ (`is_approved`):** รอบสอบใหม่จะมีค่าเริ่มต้นเป็น `FALSE` เมื่ออาจารย์ตรวจความเรียบร้อยและกดอนุมัติเป็น `TRUE` รอบสอบจึงจะปรากฏบนหน้าจอของนิสิตที่อยู่ในรายวิชานั้น
* **การคัดกรองสิทธิ์เฉพาะบุคคล (`exam_whitelists`):** กรณีตั้งค่า `is_public = FALSE` ระบบจะอนุญาตเฉพาะนิสิตที่มีรายชื่ออยู่ใน Whitelist ของรอบสอบนั้นเท่านั้น

### 2.3 ระบบคลังโจทย์และชุดข้อมูลทดสอบ (Problem Bank & Test Cases)
* **การสร้างโจทย์ (`problems`):** เก็บโจทย์ในคลังส่วนตัวเพื่อนำไปใช้ซ้ำได้หลายรอบสอบ กำหนดรายละเอียดโจทย์, คะแนนตั้งต้น (`max_score`), Time Limit, Memory Limit, โค้ดเฉลยต้นแบบ (`reference_solution`) และเกณฑ์ความเหมือนเชิงความหมาย (`semantic_threshold` ค่าเริ่มต้น `95.00%`)
* **การตั้งค่าภาษาและ Library:** เลือกภาษาที่อนุญาตได้หลายภาษาต่อโจทย์ (`problem_languages`) และตั้งโหมดควบคุม Library (`UNRESTRICTED`, `NO_LIBRARY`, `STANDARD_ONLY`) พร้อมรายการที่อนุญาต/ห้ามใช้ (`problem_libraries`)
* **ชุดข้อมูลทดสอบ (`test_cases`):** แยกเป็น **Public Test Cases (`is_public = TRUE`)** สำหรับให้นิสิตเห็นและรันทดสอบ และ **Hidden Test Cases (`is_public = FALSE`)** สำหรับใช้ตรวจตัดสินคะแนนจริงเท่านั้น
* **การจัดชุดข้อสอบ (`exam_problems`):** ดึงโจทย์จากคลังลงรอบสอบ กำหนดลำดับข้อ (`order_no`) และปรับคะแนนเต็มเฉพาะรอบสอบ (`assigned_score`)

### 2.4 หน้าจอทำข้อสอบและการรันทดสอบ (Exam Workspace & Execution)
* **หน้าจอ Split-Screen:** ฝั่งซ้ายแสดงโจทย์ เงื่อนไข Input/Output กฎ Library และ Public Test Cases ฝั่งขวาเป็น Code Editor เลือกภาษาได้ พร้อมตัวนับถอยหลังเวลาสอบ
* **Dry Run (Run Code):** ทดสอบรันโค้ดกับ Public Test Cases หรือ Custom Input ก่อนส่งจริง (ไม่นับเป็นครั้งที่ส่งตรวจ)
* **การส่งคำตอบจริง (`submissions`):** บันทึกซอร์สโค้ด เลขครั้งที่ส่ง (`attempt_no`) สถานะเริ่มต้น `PENDING` และส่งเข้าคิวประมวลผลเบื้องหลัง

### 2.5 ระบบตรวจประเมินผลอัตโนมัติ (Docker Sandbox & DeepSeek LLM Engine)
* **ขั้นตอนที่ 1 (Docker Sandbox):** คอมไพล์และรันโค้ดใน Container แยกส่วนทีละ Test Case บันทึก `actual_output`, `runtime_ms`, `memory_kb` ลง `submission_test_results` และสรุปสถานะ (`AC`, `WA`, `RE`, `CE`, `TLE`)
* **ขั้นตอนที่ 2 (Exact Match & Semantic Similarity):** เทียบผลลัพธ์ตรงตัวอักษรก่อน หากไม่ตรงแต่ต่างกันเพียงรูปแบบข้อความ ระบบส่งให้ DeepSeek LLM ประเมิน `semantic_similarity` เทียบกับ `semantic_threshold`
* **ขั้นตอนที่ 3 (AI Logic, Library & Quality Evaluation):** DeepSeek วิเคราะห์โค้ดเทียบกับ `reference_solution` และกฎ Library บันทึก `library_compliant`, `logic_similarity`, `code_quality_score`, `final_score` และ `ai_feedback` ลง `evaluation_results`

### 2.6 แดชบอร์ด รายงานผล และผู้ดูแลระบบ (Analytics, Leaderboard & Admin)
* **Leaderboard & Post-Exam Review:** แสดงอันดับคะแนนเรียงตามคะแนนรวมและ `runtime_ms` และอนุญาตให้นิสิตดูโค้ดที่ส่งพร้อม `ai_feedback` ย้อนหลังเมื่ออาจารย์เปิดสิทธิ์
* **Instructor Analytics & Export:** ดูสถิติการทำผ่านรายข้อ คะแนนรายบุคคล และส่งออกเป็นไฟล์ Excel (`.xlsx`) หรือ Google Sheets
* **Super Admin Console:** จัดการสิทธิ์ผู้ใช้ ระงับบัญชี และดูสถานะการทำงานของ Docker Worker และ Ollama Service

---

## 3. เส้นทางผู้ใช้งาน (User Journeys)

### 3.1 ฝั่งอาจารย์ผู้สอน (Instructor Flow)
1. **เข้าสู่ระบบ:** ล็อกอินด้วยบัญชี `@msu.ac.th` (รหัสผ่านหรือ Google SSO) เข้าสู่ Dashboard อาจารย์
2. **สร้างรายวิชาและเพิ่มผู้เรียน:** สร้างรายวิชาใหม่ (`courses`) และเพิ่มรายชื่อนิสิตเข้าสู่รายวิชา (`user_courses`)
3. **เตรียมคลังโจทย์:** สร้างโจทย์ กำหนดข้อจำกัดเวลา/หน่วยความจำ ภาษาที่อนุญาต กฎ Library กรอก `reference_solution` และเพิ่ม Public/Hidden Test Cases
4. **สร้างและอนุมัติรอบสอบ:** เลือกรายวิชา สร้างรอบสอบ ดึงโจทย์จากคลังมากำหนดลำดับและคะแนน (`exam_problems`) แล้วกด **อนุมัติ (`is_approved = TRUE`)**
5. **ติดตามผลและส่งออกคะแนน:** ปรับเวลาสอบหากจำเป็น ดูสถิติรายข้อ อ่านผลวิเคราะห์จาก AI และ Export คะแนนเป็น Excel

### 3.2 ฝั่งผู้สอบ / นิสิต (Student Flow)
1. **ลงทะเบียน / เข้าสู่ระบบ:** สมัครสมาชิกด้วยรหัสนิสิต อีเมล `@msu.ac.th` หรือเข้าสู่ระบบด้วย Google SSO
2. **เลือกรายวิชาและรอบสอบ:** ดูรายวิชาที่สังกัดและรอบสอบที่ได้รับการอนุมัติแล้ว กดเข้าสอบ (กรอก `room_code` หากมี)
3. **ทำข้อสอบและทดสอบโค้ด:** อ่านโจทย์ฝั่งซ้าย พิมพ์โค้ดฝั่งขวา กด **Run Code** ทดสอบกับ Public Test Cases จนมั่นใจ
4. **ส่งคำตอบและรับผลประเมิน:** กด **Submit** เพื่อส่งเข้าคิว Docker Sandbox และ DeepSeek LLM จากนั้นดูสถานะ คะแนน และเวลาที่ใช้
5. **ดูอันดับและทบทวนผล:** ดูอันดับบน Leaderboard และกลับมาอ่าน `ai_feedback` ย้อนหลังเมื่ออาจารย์เปิดสิทธิ์ Review

### 3.3 ฝั่งผู้ดูแลระบบ (Super Admin Flow)
1. **เข้าสู่ระบบ:** ล็อกอินด้วยบัญชีสิทธิ์ `SUPER_ADMIN`
2. **จัดการบัญชีและสิทธิ์:** ปรับบทบาทผู้ใช้ที่เป็นอาจารย์จาก `STUDENT` เป็น `INSTRUCTOR` หรือระงับบัญชีที่มีปัญหา
3. **ตรวจสอบสถานะระบบ:** ตรวจสอบสุขภาพของ Docker Containers และคิวงานของ Ollama/DeepSeek ก่อนช่วงสอบจริง

---

## 4. โครงสร้างฐานข้อมูลและ ER Diagram (Database Architecture)

แผนภาพ ER Diagram ของระบบ **IPASS** (รูปแบบ ERDPlus) ประกอบด้วย **12 Entities (สี่เหลี่ยมผืนผ้า)** และ **19 Relationships (สี่เหลี่ยมเปียกปูน)** โดยใน 19 เส้นนี้มี 3 เส้นที่เป็นความสัมพันธ์แบบ **M:N** ซึ่งเมื่อแปลงเป็นฐานข้อมูลเชิงสัมพันธ์ใน PostgreSQL / Supabase จะได้ทั้งหมด **15 ตาราง**

### 4.1 รายละเอียด Entity ทั้ง 12 กล่อง (Data Dictionary)

#### 1. `roles` (บทบาทผู้ใช้งาน) — 3 ฟิลด์ *(ERDPlus: 3 วงรี)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `role_id` | PK | `SERIAL` | รหัสอ้างอิงบทบาทผู้ใช้ | `1` |
| `role_name` | UNIQUE | `VARCHAR(30)` | ชื่อบทบาทมาตรฐาน (RBAC) | `INSTRUCTOR`, `STUDENT`, `SUPER_ADMIN` |
| `description` | - | `TEXT` | คำอธิบายขอบเขตสิทธิ์ของบทบาท | `อาจารย์ผู้สอน สร้างรายวิชา โจทย์ และรอบสอบได้` |

#### 2. `users` (บัญชีผู้ใช้งาน) — 11 ฟิลด์ *(ERDPlus: 10 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `user_id` | PK | `BIGSERIAL` | รหัสประจำตัวผู้ใช้ในระบบ | `1001` |
| `role_id` | FK | `INT` | อ้างอิงบทบาทจาก `roles(role_id)` | `3` |
| `student_no` | UNIQUE | `VARCHAR(20)` | รหัสนิสิต (อาจารย์/แอดมินเป็น NULL ได้) | `65011212001` |
| `email` | UNIQUE | `VARCHAR(100)` | อีเมลองค์กร `@msu.ac.th` สำหรับล็อกอิน | `65011212001@msu.ac.th` |
| `password_hash` | - | `VARCHAR(255)` | รหัสผ่านเข้ารหัสด้วย `bcrypt` (NULL ได้ถ้าใช้ SSO) | `$2b$12$KIX9v8...` |
| `google_sub` | UNIQUE | `VARCHAR(255)` | รหัสอ้างอิงบัญชี Google OAuth 2.0 | `1098234712983471298` |
| `fullname` | - | `VARCHAR(150)` | ชื่อ-นามสกุลผู้ใช้งาน | `สมชาย ใจดี` |
| `status` | - | `VARCHAR(20)` | สถานะบัญชี (`ACTIVE`, `SUSPENDED`) | `ACTIVE` |
| `last_login_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่เข้าสู่ระบบครั้งล่าสุด | `2026-12-15 09:30:00+07` |
| `created_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่สร้างบัญชี | `2026-08-01 10:00:00+07` |
| `updated_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่แก้ไขข้อมูลล่าสุด | `2026-12-15 09:30:00+07` |

#### 3. `courses` (รายวิชา) — 6 ฟิลด์ *(ERDPlus: 5 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `course_id` | PK | `BIGSERIAL` | รหัสอ้างอิงรายวิชา | `10` |
| `instructor_id` | FK | `BIGINT` | รหัสอาจารย์ผู้สร้างรายวิชา อ้างอิง `users(user_id)` | `1002` |
| `course_code` | - | `VARCHAR(20)` | รหัสวิชาตามหลักสูตร | `1204201` |
| `course_name` | - | `VARCHAR(150)` | ชื่อรายวิชา | `Data Structures and Algorithms` |
| `semester` | - | `VARCHAR(20)` | ภาคการศึกษาและปีการศึกษา | `2/2569` |
| `created_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่สร้างรายวิชา | `2026-11-01 08:00:00+07` |

#### 4. `exams` (รอบสอบ) — 15 ฟิลด์ *(ERDPlus: 13 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `exam_id` | PK | `BIGSERIAL` | รหัสอ้างอิงรอบสอบ | `50` |
| `course_id` | FK | `BIGINT` | รหัสรายวิชา อ้างอิง `courses(course_id)` | `10` |
| `instructor_id` | FK | `BIGINT` | รหัสอาจารย์ผู้สร้างรอบสอบ อ้างอิง `users(user_id)` | `1002` |
| `title` | - | `VARCHAR(200)` | ชื่อรอบสอบ | `สอบกลางภาคปฏิบัติการ ครั้งที่ 1` |
| `description` | - | `TEXT` | คำชี้แจงและกติกาการสอบ | `ห้ามเปิดเอกสารภายนอก เวลาทำ 2 ชม.` |
| `is_public` | - | `BOOLEAN` | เปิดให้ทุกคนในวิชาสอบได้หรือไม่ (`FALSE` = ใช้ Whitelist) | `TRUE` |
| `is_approved` | - | `BOOLEAN` | สถานะอนุมัติเผยแพร่ (`TRUE` นิสิตจึงมองเห็น) | `TRUE` |
| `room_code` | - | `VARCHAR(50)` | รหัสเข้าห้องสอบเพิ่มเติม (NULL ได้) | `MSU-2026` |
| `opens_at` | - | `TIMESTAMPTZ` | วัน-เวลาเปิดให้เข้าทำข้อสอบ | `2026-12-20 09:00:00+07` |
| `closes_at` | - | `TIMESTAMPTZ` | วัน-เวลาปิดรับคำตอบ | `2026-12-20 11:00:00+07` |
| `allow_review` | - | `BOOLEAN` | เปิดให้นิสิตดูโค้ดและ `ai_feedback` ย้อนหลังหรือไม่ | `TRUE` |
| `leaderboard_enabled` | - | `BOOLEAN` | เปิดแสดงตารางอันดับคะแนนหรือไม่ | `TRUE` |
| `status` | - | `VARCHAR(20)` | สถานะรอบสอบ (`DRAFT`, `OPEN`, `CLOSED`) | `OPEN` |
| `created_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่สร้างรอบสอบ | `2026-12-10 14:00:00+07` |
| `updated_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่แก้ไขรอบสอบล่าสุด | `2026-12-15 10:00:00+07` |

#### 5. `exam_whitelists` (รายชื่อผู้มีสิทธิ์เข้าสอบเฉพาะบุคคล) — 5 ฟิลด์ *(ERDPlus: 3 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `whitelist_id` | PK | `BIGSERIAL` | รหัสอ้างอิงรายการสิทธิ์เข้าสอบ | `301` |
| `exam_id` | FK | `BIGINT` | รหัสรอบสอบ อ้างอิง `exams(exam_id)` | `50` |
| `student_id` | FK | `BIGINT` | รหัสนิสิต อ้างอิง `users(user_id)` (Nullable) | `1001` |
| `student_email` | - | `VARCHAR(100)` | อีเมลนิสิตที่มีสิทธิ์สอบ (ใช้ผูกบัญชีอัตโนมัติ) | `65011212001@msu.ac.th` |
| `added_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่เพิ่มรายชื่อเข้าระบบ | `2026-12-12 16:00:00+07` |

#### 6. `languages` (ภาษาโปรแกรมที่ระบบรองรับ) — 5 ฟิลด์ *(ERDPlus: 5 วงรี)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `language_id` | PK | `SERIAL` | รหัสอ้างอิงภาษาโปรแกรม | `1` |
| `language_code` | UNIQUE | `VARCHAR(30)` | โค้ดเรียกใช้ Docker Sandbox | `python3`, `cpp17`, `java17` |
| `display_name` | - | `VARCHAR(50)` | ชื่อภาษาที่แสดงบนหน้าจอ | `Python 3.12` |
| `version` | - | `VARCHAR(30)` | เวอร์ชันของ Compiler / Interpreter | `3.12.4` |
| `is_active` | - | `BOOLEAN` | เปิดใช้งานภาษานี้ในระบบหรือไม่ | `TRUE` |

#### 7. `problems` (คลังโจทย์ปัญหา) — 17 ฟิลด์ *(ERDPlus: 15 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `problem_id` | PK | `BIGSERIAL` | รหัสอ้างอิงโจทย์ในคลัง | `200` |
| `instructor_id` | FK | `BIGINT` | รหัสอาจารย์ผู้แต่งโจทย์ อ้างอิง `users(user_id)` | `1002` |
| `reference_language_id` | FK | `INT` | รหัสภาษาของโค้ดเฉลย อ้างอิง `languages(language_id)` | `1` |
| `problem_code` | UNIQUE | `VARCHAR(30)` | รหัสย่อของโจทย์ | `PROB-SORT-01` |
| `title` | - | `VARCHAR(200)` | ชื่อโจทย์ | `การเรียงลำดับข้อมูลด้วย Bubble Sort` |
| `category` | - | `VARCHAR(100)` | หมวดหมู่ของโจทย์ | `Sorting` |
| `statement` | - | `TEXT` | เนื้อหาคำอธิบายโจทย์ (รองรับ Markdown) | `จงเขียนโปรแกรมรับจำนวนเต็ม N ตัว...` |
| `input_description` | - | `TEXT` | คำอธิบายรูปแบบข้อมูลนำเข้า | `บรรทัดแรกเป็นจำนวนเต็ม N (1 <= N <= 1000)` |
| `output_description` | - | `TEXT` | คำอธิบายรูปแบบผลลัพธ์ที่ต้องการ | `แสดงตัวเลขเรียงจากน้อยไปมาก คั่นด้วยช่องว่าง` |
| `max_score` | - | `DECIMAL(5,2)` | คะแนนเต็มตั้งต้นของโจทย์ | `100.00` |
| `time_limit_sec` | - | `DECIMAL(5,2)` | เวลาสูงสุดที่อนุญาตให้รัน (วินาที) | `2.00` |
| `memory_limit_mb` | - | `INT` | หน่วยความจำสูงสุดที่อนุญาต (MB) | `256` |
| `library_constraint_mode` | - | `VARCHAR(30)` | โหมดควบคุม Library (`UNRESTRICTED`, `NO_LIBRARY`, `STANDARD_ONLY`) | `NO_LIBRARY` |
| `semantic_threshold` | - | `DECIMAL(5,2)` | เกณฑ์เปอร์เซ็นต์ความเหมือนเชิงความหมายสำหรับ AI | `95.00` |
| `reference_solution` | - | `TEXT` | โค้ดเฉลยต้นแบบสำหรับให้ DeepSeek เทียบตรรกะ | `n = int(input())\narr = list(...)` |
| `created_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่สร้างโจทย์ | `2026-12-01 11:00:00+07` |
| `updated_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่แก้ไขโจทย์ล่าสุด | `2026-12-05 15:20:00+07` |

#### 8. `problem_libraries` (กฎควบคุมการใช้ Library) — 4 ฟิลด์ *(ERDPlus: 3 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `problem_lib_id` | PK | `BIGSERIAL` | รหัสอ้างอิงกฎ Library | `401` |
| `problem_id` | FK | `BIGINT` | รหัสโจทย์ อ้างอิง `problems(problem_id)` | `200` |
| `library_name` | - | `VARCHAR(100)` | ชื่อ Library ที่กำหนดเงื่อนไข | `numpy`, `math` |
| `rule_type` | - | `VARCHAR(20)` | ประเภทกฎ (`ALLOWED`, `FORBIDDEN`) | `FORBIDDEN` |

#### 9. `exam_problems` (การจัดชุดโจทย์ลงในรอบสอบ) — 5 ฟิลด์ *(ERDPlus: 3 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `exam_problem_id` | PK | `BIGSERIAL` | รหัสอ้างอิงโจทย์ในรอบสอบนั้นๆ | `501` |
| `exam_id` | FK | `BIGINT` | รหัสรอบสอบ อ้างอิง `exams(exam_id)` | `50` |
| `problem_id` | FK | `BIGINT` | รหัสโจทย์ อ้างอิง `problems(problem_id)` | `200` |
| `assigned_score` | - | `DECIMAL(5,2)` | คะแนนเต็มที่ปรับเฉพาะรอบสอบนี้ | `20.00` |
| `order_no` | - | `INT` | ลำดับข้อในรอบสอบ | `1` |

#### 10. `test_cases` (ชุดข้อมูลทดสอบ) — 7 ฟิลด์ *(ERDPlus: 6 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `test_case_id` | PK | `BIGSERIAL` | รหัสอ้างอิงชุดทดสอบ | `601` |
| `problem_id` | FK | `BIGINT` | รหัสโจทย์ อ้างอิง `problems(problem_id)` | `200` |
| `input_data` | - | `TEXT` | ข้อมูลนำเข้าป้อนผ่าน stdin | `5\n4 2 5 1 3` |
| `expected_output` | - | `TEXT` | ผลลัพธ์ที่คาดหวัง (ซ่อนจาก Client ถ้าเป็น Hidden) | `1 2 3 4 5` |
| `is_public` | - | `BOOLEAN` | `TRUE` = Public, `FALSE` = Hidden | `FALSE` |
| `score_weight` | - | `DECIMAL(5,2)` | น้ำหนักคะแนนของชุดทดสอบนี้ | `25.00` |
| `order_no` | - | `INT` | ลำดับการรันชุดทดสอบ | `1` |

#### 11. `submissions` (ประวัติการส่งคำตอบ) — 13 ฟิลด์ *(ERDPlus: 10 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `submission_id` | PK | `BIGSERIAL` | รหัสอ้างอิงการส่งคำตอบ | `9001` |
| `exam_problem_id` | FK | `BIGINT` | โจทย์ในรอบสอบ อ้างอิง `exam_problems(exam_problem_id)` | `501` |
| `student_id` | FK | `BIGINT` | รหัสนิสิตผู้ส่ง อ้างอิง `users(user_id)` | `1001` |
| `language_id` | FK | `INT` | รหัสภาษาที่เลือกส่ง อ้างอิง `languages(language_id)` | `1` |
| `attempt_no` | - | `INT` | เลขครั้งที่ส่งของนิสิตในข้อนี้ | `2` |
| `source_code` | - | `TEXT` | ซอร์สโค้ดที่นิสิตส่งมา | `print(" ".join(...))` |
| `status` | - | `VARCHAR(20)` | สถานะ (`PENDING`, `AC`, `WA`, `RE`, `CE`, `TLE`) | `AC` |
| `passed_cases` | - | `INT` | จำนวน Test Cases ที่ผ่าน | `4` |
| `total_cases` | - | `INT` | จำนวน Test Cases ทั้งหมด | `4` |
| `runtime_ms` | - | `INT` | เวลารันใน Docker (มิลลิวินาที) | `42` |
| `memory_kb` | - | `INT` | หน่วยความจำสูงสุดที่ใช้ (กิโลไบต์) | `14520` |
| `error_message` | - | `TEXT` | ข้อความ Error จาก Compiler/Runtime (ถ้ามี) | `NULL` |
| `submitted_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่กดส่งคำตอบ | `2026-12-20 09:45:12+07` |

#### 12. `evaluation_results` (ผลการประเมินเชิงลึกจาก AI) — 10 ฟิลด์ *(ERDPlus: 9 วงรี ไม่รวม FK)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `evaluation_id` | PK | `BIGSERIAL` | รหัสอ้างอิงผลประเมินจาก AI | `7001` |
| `submission_id` | FK, UNIQUE | `BIGINT` | อ้างอิงการส่งแบบ 1:1 `submissions(submission_id)` | `9001` |
| `evaluation_method` | - | `VARCHAR(30)` | วิธีประเมิน (`EXACT_MATCH`, `AI_SEMANTIC`, `HYBRID`) | `HYBRID` |
| `semantic_similarity` | - | `DECIMAL(5,2)` | เปอร์เซ็นต์ความเหมือนเชิงความหมาย (0–100) | `98.50` |
| `library_compliant` | - | `BOOLEAN` | ผ่านเงื่อนไขกฎการใช้ Library หรือไม่ | `TRUE` |
| `logic_similarity` | - | `DECIMAL(5,2)` | เปอร์เซ็นต์ความสอดคล้องของตรรกะเทียบกับเฉลย | `92.00` |
| `code_quality_score` | - | `DECIMAL(5,2)` | คะแนนคุณภาพและความสะอาดของโค้ด | `88.00` |
| `final_score` | - | `DECIMAL(5,2)` | คะแนนสุทธิหลังรวมผล Sandbox + AI | `20.00` |
| `ai_feedback` | - | `TEXT` | ข้อเสนอแนะเชิงลึกจาก DeepSeek LLM | `อัลกอริทึมถูกต้อง แนะนำให้ลดตัวแปรซ้ำซ้อน...` |
| `evaluated_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่ AI ประเมินเสร็จสิ้น | `2026-12-20 09:45:18+07` |

---

### 4.2 รายละเอียด 3 ความสัมพันธ์ M:N (เปียกปูนที่แปลงเป็นตารางกลาง)

#### 13. `user_courses` (สมาชิกในรายวิชา) — 4 ฟิลด์ *(ERDPlus: เปียกปูนมี 1 วงรี `enrolled_at`)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `user_course_id` | PK | `BIGSERIAL` | รหัสอ้างอิงการลงทะเบียนเข้าวิชา | `1` |
| `user_id` | FK | `BIGINT` | รหัสผู้ใช้งาน/นิสิต อ้างอิง `users(user_id)` | `1001` |
| `course_id` | FK | `BIGINT` | รหัสรายวิชา อ้างอิง `courses(course_id)` | `10` |
| `enrolled_at` | - | `TIMESTAMPTZ` | วัน-เวลาที่เพิ่มเข้าสู่รายวิชา | `2026-11-05 13:00:00+07` |

#### 14. `problem_languages` (ภาษาที่อนุญาตในโจทย์) — 3 ฟิลด์ *(ERDPlus: เปียกปูนไม่มีวงรี)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `problem_lang_id` | PK | `BIGSERIAL` | รหัสอ้างอิงคู่โจทย์-ภาษา | `1` |
| `problem_id` | FK | `BIGINT` | รหัสโจทย์ อ้างอิง `problems(problem_id)` | `200` |
| `language_id` | FK | `INT` | รหัสภาษาที่อนุญาต อ้างอิง `languages(language_id)` | `1` |

#### 15. `submission_test_results` (ผลตรวจราย Test Case) — 6 ฟิลด์ *(ERDPlus: เปียกปูนมี 3 วงรี)*
| ชื่อฟิลด์ | Key | ชนิดข้อมูล (PostgreSQL) | หน้าที่การใช้งาน | ตัวอย่างข้อมูล |
| :--- | :---: | :--- | :--- | :--- |
| `sub_test_result_id` | PK | `BIGSERIAL` | รหัสอ้างอิงผลตรวจรายเคส | `15001` |
| `submission_id` | FK | `BIGINT` | รหัสการส่งคำตอบ อ้างอิง `submissions(submission_id)` | `9001` |
| `test_case_id` | FK | `BIGINT` | รหัสชุดทดสอบ อ้างอิง `test_cases(test_case_id)` | `601` |
| `actual_output` | - | `TEXT` | ผลลัพธ์จริงที่รันได้จาก Docker Sandbox | `1 2 3 4 5` |
| `is_passed` | - | `BOOLEAN` | ผ่านชุดทดสอบนี้หรือไม่ | `TRUE` |
| `runtime_ms` | - | `INT` | เวลารันเฉพาะชุดทดสอบนี้ (มิลลิวินาที) | `12` |

---

### 4.3 สรุปความสัมพันธ์ทั้งหมด 19 เส้น (Relationships)

| ลำดับ | ชื่อเปียกปูน | Entity ที่เชื่อม | Cardinality | เชื่อมเพื่ออะไร |
| :---: | :--- | :--- | :---: | :--- |
| 1 | `assigned_to` | `roles` — `users` | **1 : N** | กำหนดสิทธิ์การใช้งาน (RBAC) ให้ผู้ใช้แต่ละคน |
| 2 | `creates_course` | `users` — `courses` | **1 : N** | บันทึกความเป็นเจ้าของรายวิชาว่าอาจารย์คนใดเป็นผู้สร้าง |
| 3 | `user_courses` | `users` — `courses` | **M : N** | เก็บรายชื่อสมาชิก/นิสิตที่สังกัดอยู่ในแต่ละรายวิชา |
| 4 | `holds` | `courses` — `exams` | **1 : N** | ผูกรอบสอบเข้ากับรายวิชา (1 รายวิชาจัดสอบได้หลายรอบ) |
| 5 | `creates_exam` | `users` — `exams` | **1 : N** | บันทึกว่าอาจารย์คนใดเป็นผู้สร้างและรับผิดชอบรอบสอบนั้น |
| 6 | `restricts_access` | `exams` — `exam_whitelists` | **1 : N** | คัดกรองรายชื่อผู้มีสิทธิ์เข้าสอบเฉพาะบุคคลในรอบสอบแบบปิด |
| 7 | `whitelisted_in` | `users` — `exam_whitelists` | **1 : N** | ผูกบัญชีผู้ใช้จริงเข้ากับรายการสิทธิ์สอบที่เพิ่มอีเมลล่วงหน้า |
| 8 | `authors` | `users` — `problems` | **1 : N** | เก็บความเป็นเจ้าของโจทย์ในคลังข้อสอบของอาจารย์แต่ละท่าน |
| 9 | `reference_lang` | `languages` — `problems` | **1 : N** | ระบุว่าโค้ดเฉลยต้นแบบ (`reference_solution`) เขียนด้วยภาษาใด |
| 10 | `problem_languages` | `problems` — `languages` | **M : N** | กำหนดว่าโจทย์ 1 ข้ออนุญาตให้เขียนตอบได้กี่ภาษา |
| 11 | `defines_lib_rules` | `problems` — `problem_libraries` | **1 : N** | กำหนดรายการ Library ที่อนุญาต/ห้ามใช้เฉพาะโจทย์แต่ละข้อ |
| 12 | `has_tests` | `problems` — `test_cases` | **1 : N** | เก็บชุดข้อมูลทดสอบ Public และ Hidden ของโจทย์แต่ละข้อ |
| 13 | `contains` | `exams` — `exam_problems` | **1 : N** | บรรจุโจทย์หลายข้อลงใน 1 รอบสอบพร้อมจัดลำดับและคะแนน |
| 14 | `assigned_to_exam` | `problems` — `exam_problems` | **1 : N** | ทำให้โจทย์ 1 ข้อในคลังสามารถนำไปใช้ซ้ำได้หลายรอบสอบ |
| 15 | `receives` | `exam_problems` — `submissions` | **1 : N** | ระบุว่าการส่งคำตอบเป็นของโจทย์ข้อไหนและอยู่ในรอบสอบใด |
| 16 | `submits` | `users` — `submissions` | **1 : N** | เก็บประวัติการส่งคำตอบทั้งหมดของนิสิตแต่ละคน |
| 17 | `written_in` | `languages` — `submissions` | **1 : N** | บันทึกภาษาที่นิสิตใช้ส่งคำตอบเพื่อให้ Docker เลือก Container ถูก |
| 18 | `submission_test_results` | `submissions` — `test_cases` | **M : N** | บันทึกผลลัพธ์จริง สถานะผ่าน/ไม่ผ่าน และเวลารันแยกย่อยราย Test Case |
| 19 | `analyzed_by_ai` | `submissions` — `evaluation_results` | **1 : 1** | เชื่อมผลการวิเคราะห์เชิงลึกจาก DeepSeek LLM เข้ากับการส่งคำตอบนั้น |

---

## 5. กติกาเชิงตรรกะที่สำคัญสำหรับการพัฒนา (Core Business Rules)

1. **เงื่อนไขการแสดงผลรอบสอบฝั่งนิสิต:** ระบบจะแสดงรอบสอบให้นิสิตเห็นเมื่อ `exams.is_approved = TRUE` และผู้ใช้งานมีชื่ออยู่ใน `user_courses` ของ `exams.course_id` นั้น (และผ่าน `exam_whitelists` หาก `is_public = FALSE`)
2. **การรักษาความลับของ Hidden Test Cases:** API ฝั่งนิสิตต้องส่งกลับเฉพาะ `test_cases` ที่ `is_public = TRUE` เท่านั้น ห้ามส่งค่า `expected_output` ของเคสที่ `is_public = FALSE` หรือ `problems.reference_solution` ไปยัง Client ระหว่างการสอบโดยเด็ดขาด
3. **การประมวลผลแบบ Asynchronous Queue:** การส่งคำตอบ (`submissions`) ต้องบันทึกสถานะเริ่มต้นเป็น `PENDING` และส่งงานเข้าคิวประมวลผลเบื้องหลัง เพื่อไม่ให้การรัน Docker Sandbox และ DeepSeek LLM บล็อกเธรดหลัก