# IPASS: Intelligent Programming Assessment System

**ระบบการประเมินผลการเขียนโปรแกรมอัจฉริยะ (Intelligent Programming Assessment System)**

IPASS เป็นเว็บแอปพลิเคชันสำหรับจัดการสอบและตรวจประเมินผลซอร์สโค้ดการเขียนโปรแกรมแบบอัตโนมัติ โดยผสานการทำงานระหว่าง **การรันทดสอบในสภาพแวดล้อมจำลอง (Docker Sandbox)** และ **การวิเคราะห์ความถูกต้องเชิงตรรกะและคุณภาพโค้ดด้วยโมเดลภาษาขนาดใหญ่ (DeepSeek LLM)** เพื่อลดภาระการตรวจงานของผู้สอน ยกระดับความยุติธรรมในการวัดผล และให้ผลป้อนกลับเชิงลึกแก่นิสิต

## 1. ขอบเขตของระบบ (Project Scope)

### 1.1 ขอบเขตด้านผู้ใช้งาน (User Scope)

ระบบแบ่งสิทธิ์การเข้าถึงและบทบาทผู้ใช้งานออกเป็น 3 ระดับ (กำหนดสิทธิ์แบบ 1 ผู้ใช้งาน ต่อ 1 บทบาท):

1. **ผู้ดูแลระบบสูงสุด (`SUPER_ADMIN`):**

   * จัดการบัญชีผู้ใช้งานทั้งหมดในระบบ (ค้นหา ระงับการใช้งาน หรือเปิดใช้งานบัญชี)

   * กำหนดและปรับเปลี่ยนบทบาทของผู้ใช้งาน (`INSTRUCTOR` และ `STUDENT`)

   * ตรวจสอบสถานะการทำงานภาพรวมของระบบ (System Health, Sandbox Workers, LLM API Status)

2. **อาจารย์ผู้สอน (`INSTRUCTOR`):**

   * สร้าง แก้ไข จัดเก็บ (Archive) และบริหารจัดการคลังโจทย์ปัญหาการเขียนโปรแกรม

   * กำหนดชุดข้อมูลทดสอบแบบเปิดเผย (Public Test Cases) และแบบซ่อน (Hidden Test Cases) พร้อมน้ำหนักคะแนน

   * กำหนดนโยบายการใช้ Library และซอร์สโค้ดเฉลย (`reference_solution`) เพื่อเป็นเกณฑ์ให้ AI ตรวจตรรกะ

   * สร้างรอบการสอบ (Exam) กำหนดรูปแบบการเข้าสอบ (Public หรือ Private Whitelist/Room Code) และตั้งเวลาเปิด-ปิดอัตโนมัติ

   * ติดตามความคืบหน้าการส่งงานแบบเรียลไทม์ ตรวจสอบโค้ดและคำอธิบายจาก AI และส่งออกผลคะแนน (Export CSV/Excel)

3. **นิสิตผู้เข้าสอบ (`STUDENT`):**

   * เข้าสู่ระบบผ่านบัญชี Google OAuth ขององค์กร (`@msu.ac.th`) หรือบัญชีที่ลงทะเบียน

   * ค้นหาและเข้าร่วมรอบการสอบที่มีสิทธิ์ (รอบ Public หรือรอบ Private ที่มีชื่อใน Whitelist)

   * เขียน ทดสอบรันโค้ดกับ Public Test Cases และส่งคำตอบผ่าน Web IDE

   * ดูผลการตรวจประเมิน คะแนน และคำแนะนำการปรับปรุงโค้ดจาก AI (เมื่ออาจารย์เปิดสิทธิ์ `allow_review`)

### 1.2 ขอบเขตด้านเทคนิคและการตรวจประเมิน (Technical & Evaluation Scope)

* **รองรับภาษาโปรแกรมมาตรฐาน 4 ภาษา:**

  1. `Python 3.12` (`.py`)

  2. `C++17` (`.cpp`)

  3. `Java OpenJDK 17` (`.java`)

  4. `C11` (`.c`)

* **สภาพแวดล้อมการรันโค้ดที่ปลอดภัย (Isolated Sandbox):** ประมวลผลซอร์สโค้ดของนิสิตภายใน Docker Container แบบแยกส่วน ปิดการเข้าถึงเครือข่าย (No Network Access) และบังคับใช้ขีดจำกัดด้านเวลา (`time_limit_ms`) และหน่วยความจำ (`memory_limit_mb`) อย่างเคร่งครัด

* **ระบบตรวจประเมินผลแบบ 2 ขั้นตอน (Hybrid Evaluation Pipeline):**

  1. **ขั้นตอนที่ 1 (Deterministic Execution & Exact Match):** คอมไพล์และรันโปรแกรมเทียบกับ Test Cases ทั้งหมด หากโค้ดเกิด Compilation Error (`CE`), Runtime Error (`RE`) หรือ Time Limit Exceeded (`TLE`) ระบบจะหยุดและรายงานผลทันที

  2. **ขั้นตอนที่ 2 (LLM Semantic & Quality Evaluation):** หากโค้ดรันผ่านตามเงื่อนไข ระบบจะส่งซอร์สโค้ดไปยัง **DeepSeek LLM** เพื่อตรวจสอบการละเมิดเงื่อนไข Library เปรียบเทียบความถูกต้องเชิงตรรกะกับ `reference_solution` ตามเกณฑ์ `semantic_threshold` (ค่าเริ่มต้น `95.0%`) ประเมินคุณภาพโค้ด และสร้างข้อเสนอแนะเชิงสร้างสรรค์

### 1.3 ข้อจำกัดของระบบ (Out of Scope)

* ระบบไม่รองรับการจัดการโครงสร้างรายวิชา (Course Management) หรือการแบ่งกลุ่มเรียน (Sections) แต่ใช้การจัดการสิทธิ์เข้าสอบระดับรอบสอบ (`exams` และ `exam_whitelists`) โดยตรง

* ระบบไม่รองรับการเขียนโปรแกรมแบบมีส่วนติดต่อกราฟิก (GUI) หรือเว็บแอปพลิเคชัน รองรับเฉพาะการรับ-ส่งข้อมูลผ่าน Standard Input/Output (CLI-based) เท่านั้น

## 2. รายละเอียดคุณลักษณะของระบบ (Feature Specifications)

### Module 1: ระบบยืนยันตัวตนและการจัดการสิทธิ์ (Authentication & RBAC)

* **Google OAuth 2.0 Integration:** รองรับการล็อกอินด้วยอีเมลโดเมน `@msu.ac.th` โดยบันทึกค่า `google_sub` อัตโนมัติในการเข้าสู่ระบบครั้งแรก และกำหนดบทบาทเริ่มต้นเป็น `STUDENT`

* **Whitelist Auto-Linking:** เมื่อนิสิตล็อกอินครั้งแรก ระบบจะตรวจสอบอีเมลในตาราง `exam_whitelists` และผูก `student_id` เข้ากับรายการสิทธิ์สอบที่อาจารย์เพิ่มไว้ล่วงหน้าโดยอัตโนมัติ

* **Role-Based Access Control (RBAC):** ป้องกันการเข้าถึง API และหน้าเว็บไซต์ข้ามบทบาทด้วย Middleware ตรวจสอบสิทธิ์จากตาราง `users` และ `roles`

### Module 2: ระบบคลังโจทย์และชุดทดสอบ (Problem Bank & Test Case Management)

* **Problem Metadata & Constraints:** รองรับการตั้งค่ารหัสโจทย์ (`problem_code`), หมวดหมู่ (`category`), คำอธิบายโจทย์, รูปแบบ Input/Output, คะแนนเต็ม (`max_score`), Time Limit (ms) และ Memory Limit (MB)

* **Multi-Language Configuration:** ผู้สอนสามารถเลือกเปิด-ปิดภาษาโปรแกรมที่อนุญาตให้นิสิตใช้ตอบในแต่ละข้อได้อย่างอิสระผ่านตาราง `problem_languages`

* **Library Policy Enforcement:** กำหนดนโยบายควบคุมการใช้ Library ได้ 3 รูปแบบ (`UNRESTRICTED`, `NO_LIBRARY`, `ALLOWED_ONLY`) พร้อมระบุรายชื่อ Library ที่อนุญาตหรือต้องห้ามในตาราง `problem_libraries`

* **Test Case Manager:** แยกชุดทดสอบเป็น **Public Test Cases** (ให้นิสิตกดรันทดสอบดูผลลัพธ์ได้ก่อนส่งจริง) และ **Hidden Test Cases** (ใช้สำหรับคิดคะแนนจริงหลังกดส่งคำตอบ) โดยกำหนดน้ำหนักคะแนน (`score_weight`) แยกแต่ละเคสได้

* **Reference Solution:** พื้นที่เก็บโค้ดเฉลยของอาจารย์พร้อมระบุภาษาหลัก เพื่อใช้เป็นต้นแบบเปรียบเทียบตรรกะกับโค้ดของนิสิต

### Module 3: ระบบบริหารจัดการรอบการสอบ (Exam Room & Access Control)

* **Dual Access Modes (Public & Private):**

  * **Public Mode (`is_public = TRUE`):** เปิดให้นิสิตทุกคนในระบบมองเห็นและเข้าร่วมทำข้อสอบได้ทันทีโดยไม่ต้องตรวจสอบรายชื่อ

  * **Private Mode (`is_public = FALSE`):** จำกัดสิทธิ์เฉพาะนิสิตที่มีอีเมลใน `exam_whitelists` และ/หรือต้องกรอกรหัสห้องสอบ (`room_code`) ที่ถูกต้อง

* **Automated Exam Scheduling:** ควบคุมสถานะรอบสอบ (`DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`) ตามวันและเวลา `opens_at` และ `closes_at` อัตโนมัติ พร้อมฟีเจอร์ขยายเวลาสอบ (`closes_at`) แบบเรียลไทม์

* **Exam Assembly:** ดึงโจทย์จากคลังมาจัดชุดลงรอบสอบ (`exam_problems`) กำหนดลำดับข้อ (`order_no`) และปรับเปลี่ยนคะแนนเต็มเฉพาะรอบสอบนั้น (`assigned_score`) ได้โดยไม่กระทบต้นฉบับในคลัง

* **Post-Exam Controls:** สวิตช์ควบคุมการเปิดให้นิสิตเข้าดูเฉลย/ผลย้อนหลัง (`allow_review`) และสวิตช์เปิด-ปิดตารางจัดอันดับคะแนน (`leaderboard_enabled`)

### Module 4: สภาพแวดล้อมการเขียนโค้ดและตรวจประเมินอัจฉริยะ (Web IDE & AI Grader)

* **Web Code Editor:** รองรับ Syntax Highlighting, Auto-indentation, ตัวเลือกเปลี่ยนภาษาโปรแกรมตามที่โจทย์อนุญาต และช่องกรอก Custom Input สำหรับทดสอบรันโค้ด

* **Asynchronous Grading Queue:** เมื่อนิสิตกดส่งคำตอบ (`Submit`) ระบบจะบันทึกข้อมูลลง `submissions` ด้วยสถานะ `PENDING` และส่งงานเข้าคิวประมวลผลของ Docker Sandbox เพื่อไม่ให้หน้าเว็บค้าง

* **DeepSeek LLM Evaluation Engine:**

  * วิเคราะห์โครงสร้างโค้ด (AST / Static & Semantic Analysis) เพื่อตรวจจับการแอบใช้ Library ต้องห้าม

  * คำนวณค่าความสอดคล้องเชิงตรรกะ (`logic_similarity`) เทียบกับ `reference_solution` แม้ผลลัพธ์บางเคสอาจคลาดเคลื่อนเล็กน้อยหรือเขียนด้วยอัลกอริทึมที่ต่างกัน

  * ให้คะแนนคุณภาพโค้ด (`code_quality_score`) คำนวณคะแนนสุทธิ (`final_score`) และสร้างคำอธิบายจุดเด่น-จุดควรปรับปรุง (`ai_feedback`) บันทึกลงตาราง `evaluation_results`

### Module 5: ระบบรายงานผลและแดชบอร์ด (Dashboard & Reporting)

* **Live Exam Monitor:** อาจารย์สามารถดูสถิติการส่งคำตอบ จำนวนผู้ผ่านแต่ละข้อ และสถานะการตรวจแบบเรียลไทม์

* **Student Submission History:** นิสิตสามารถดูประวัติการส่งทุกครั้ง (`attempt_no`), เวลาที่ใช้ (`runtime_ms`), หน่วยความจำ (`memory_kb`), ผลผ่านราย Test Case (`submission_test_results`) และคำแนะนำจาก AI

* **Score Export:** ส่งออกตารางสรุปคะแนนรวมและคะแนนรายข้อของนิสิตทั้งหมดในรอบสอบเป็นไฟล์ `.csv` หรือ `.xlsx`

## 3. เส้นทางของผู้ใช้งาน (User Journey)

### 3.1 เส้นทางของผู้ดูแลระบบ (`SUPER_ADMIN`)

1. **เข้าสู่ระบบ:** ล็อกอินผ่านบัญชี Google OAuth ของผู้ดูแลระบบ

2. **จัดการสิทธิ์ผู้ใช้งาน:** เข้าสู่หน้า *User Management* ค้นหาบัญชีของอาจารย์ผู้สอนที่เพิ่งเข้าสู่ระบบครั้งแรก (ซึ่งมีสถานะเริ่มต้นเป็น `STUDENT`)

3. **อัปเกรดบทบาท:** กดเปลี่ยนบทบาทของบัญชีดังกล่าวเป็น `INSTRUCTOR` และตรวจสอบความเรียบร้อยของบัญชีผู้ใช้งานทั้งหมด

4. **ตรวจสอบระบบ:** ดูสถานะการทำงานของ Docker Sandbox และโควตาการเชื่อมต่อ DeepSeek API บนหน้า *System Dashboard*

### 3.2 เส้นทางของอาจารย์ผู้สอน (`INSTRUCTOR`)

1. **สร้างโจทย์ปัญหา:** เข้าเมนู *Problem Bank* $\rightarrow$ กดสร้างโจทย์ใหม่ กรอกรายละเอียดโจทย์ เลือกภาษาที่อนุญาต ตั้งค่านโยบาย Library ใส่ชุดข้อมูลทดสอบ (Public/Hidden) และวางโค้ดเฉลย (`reference_solution`)

2. **สร้างรอบการสอบ:** เข้าเมนู *Exams* $\rightarrow$ กดสร้างรอบสอบ ตั้งชื่อ กำหนดเวลาเปิด-ปิด (`opens_at` - `closes_at`) และเลือกรูปแบบการเข้าสอบ (Public หรือ Private)

3. **จัดชุดข้อสอบและรายชื่อผู้มีสิทธิ์:** เลือกโจทย์จากคลังเข้าสู่รอบสอบ กำหนดคะแนนและลำดับข้อ หากเป็นรอบ Private ให้อัปโหลดหรือเพิ่มอีเมลนิสิตเข้า `exam_whitelists`

4. **ควบคุมการสอบ:** เมื่อถึงเวลา `opens_at` ระบบเปิดห้องสอบอัตโนมัติ อาจารย์สามารถเฝ้าดูสถิติการส่งงานหรือกดขยายเวลาปิดสอบได้หากจำเป็น

5. **ตรวจทานและประกาศผล:** หลังหมดเวลาสอบ อาจารย์ตรวจสอบรายละเอียดคะแนนและคำวิจารณ์จาก AI กดเปิดสวิตช์ `allow_review` เพื่อให้นิสิตดูผลประเมิน และกด Export ไฟล์คะแนนส่งออก

### 3.3 เส้นทางของนิสิตผู้เข้าสอบ (`STUDENT`)

1. **เข้าสู่ระบบ:** ล็อกอินด้วยอีเมลองค์กร `@msu.ac.th` ผ่านปุ่ม *Sign in with Google*

2. **เลือกห้องสอบ:** ดูรายการรอบสอบที่เปิดอยู่บนหน้า *Dashboard* เลือกเข้าห้องสอบแบบ Public หรือห้องสอบ Private ที่ตนเองมีรายชื่อใน Whitelist (กรอก `room_code` หากระบบร้องขอ)

3. **ทำข้อสอบและทดสอบโค้ด:** อ่านโจทย์ เลือกภาษาโปรแกรมที่ถนัด พิมพ์โค้ดใน Web IDE และกดปุ่ม **Run Code** เพื่อทดสอบผลลัพธ์กับ Public Test Cases และแก้ไขบั๊กจนมั่นใจ

4. **ส่งคำตอบจริง:** กดปุ่ม **Submit** ระบบนำโค้ดเข้าสู่ Docker Sandbox และส่งต่อไปให้ DeepSeek LLM ประเมินผล

5. **ดูผลคะแนนและคำแนะนำ:** เมื่อสถานะเปลี่ยนจาก `PENDING` เป็นผลลัพธ์ (เช่น `AC`, `WA`) นิสิตสามารถดูจำนวน Test Cases ที่ผ่าน และเมื่ออาจารย์เปิด `allow_review` นิสิตจะสามารถอ่าน `ai_feedback` เพื่อนำคำแนะนำไปพัฒนาทักษะการเขียนโค้ดต่อไป

## 4. สถาปัตยกรรมเทคโนโลยี (Tech Stack)

* **Frontend:** Next.js (App Router, TypeScript, Tailwind CSS, Monaco Editor)

* **Backend API:** FastAPI (Python 3.12, SQLAlchemy / Prisma, Pydantic)

* **Code Execution Sandbox:** Docker Engine (Isolated Containers per Submission)

* **AI Evaluation Engine:** DeepSeek LLM API

* **Database:** PostgreSQL 16 (3NF Relational Schema)

* **Authentication:** Google OAuth 2.0 (`@msu.ac.th`) + JWT Session

## 5. แผนภาพความสัมพันธ์ระหว่างข้อมูล (ER Diagram - Crow's Foot Notation)

แผนภาพด้านล่างแสดงโครงสร้างความสัมพันธ์ของทั้ง **13 ตาราง** และ **18 เส้นความสัมพันธ์** ในระบบ IPASS:

```
erDiagram
    ROLES ||--o{ USERS : "assigned_to"
    USERS ||--o{ EXAMS : "creates"
    USERS ||--o{ PROBLEMS : "creates"
    EXAMS ||--o{ EXAM_WHITELISTS : "has"
    USERS |o--o{ EXAM_WHITELISTS : "listed_in"
    LANGUAGES ||--o{ PROBLEMS : "used_as_ref_in"
    PROBLEMS ||--o{ PROBLEM_LANGUAGES : "allows"
    LANGUAGES ||--o{ PROBLEM_LANGUAGES : "supported_in"
    PROBLEMS ||--o{ PROBLEM_LIBRARIES : "restricts"
    EXAMS ||--o{ EXAM_PROBLEMS : "contains"
    PROBLEMS ||--o{ EXAM_PROBLEMS : "assigned_to"
    PROBLEMS ||--o{ TEST_CASES : "has"
    EXAM_PROBLEMS ||--o{ SUBMISSIONS : "receives"
    USERS ||--o{ SUBMISSIONS : "submits"
    LANGUAGES ||--o{ SUBMISSIONS : "written_in"
    SUBMISSIONS ||--o{ SUBMISSION_TEST_RESULTS : "produces"
    TEST_CASES ||--o{ SUBMISSION_TEST_RESULTS : "tested_in"
    SUBMISSIONS ||--o| EVALUATION_RESULTS : "evaluated_as"

    ROLES {
        int role_id PK
        varchar role_name UK
        varchar description
    }

    USERS {
        int user_id PK
        int role_id FK
        varchar student_no
        varchar email UK
        varchar password_hash
        varchar google_sub UK
        varchar fullname
        varchar status
        timestamp last_login_at
        timestamp created_at
        timestamp updated_at
    }

    EXAMS {
        int exam_id PK
        int instructor_id FK
        varchar title
        text description
        boolean is_public
        varchar room_code
        timestamp opens_at
        timestamp closes_at
        boolean allow_review
        boolean leaderboard_enabled
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    EXAM_WHITELISTS {
        int whitelist_id PK
        int exam_id FK
        int student_id FK
        varchar student_email
        timestamp added_at
    }

    LANGUAGES {
        int language_id PK
        varchar name
        varchar version
        varchar file_extension
        varchar docker_image
        boolean is_active
    }

    PROBLEMS {
        int problem_id PK
        int instructor_id FK
        int reference_language_id FK
        varchar problem_code UK
        varchar title
        varchar category
        text statement
        text input_description
        text output_description
        float max_score
        int time_limit_ms
        int memory_limit_mb
        varchar library_policy
        float semantic_threshold
        text reference_solution
        varchar status
        timestamp created_at
        timestamp updated_at
    }

    PROBLEM_LANGUAGES {
        int problem_lang_id PK
        int problem_id FK
        int language_id FK
    }

    PROBLEM_LIBRARIES {
        int problem_lib_id PK
        int problem_id FK
        varchar library_name
        varchar rule_type
    }

    EXAM_PROBLEMS {
        int exam_problem_id PK
        int exam_id FK
        int problem_id FK
        float assigned_score
        int order_no
    }

    TEST_CASES {
        int test_case_id PK
        int problem_id FK
        text input_data
        text expected_output
        boolean is_public
        float score_weight
        int order_no
    }

    SUBMISSIONS {
        int submission_id PK
        int exam_problem_id FK
        int student_id FK
        int language_id FK
        int attempt_no
        text source_code
        varchar status
        int passed_cases
        int total_cases
        int runtime_ms
        int memory_kb
        text error_message
        timestamp submitted_at
    }

    SUBMISSION_TEST_RESULTS {
        int test_result_id PK
        int submission_id FK
        int test_case_id FK
        varchar verdict
        text actual_output
        boolean is_exact_match
        float semantic_score
        int runtime_ms
        int memory_kb
    }

    EVALUATION_RESULTS {
        int evaluation_id PK
        int submission_id FK, UK
        varchar evaluation_method
        boolean library_compliant
        float logic_similarity
        float code_quality_score
        float final_score
        text ai_feedback
        timestamp evaluated_at
    }

```

## 6. พจนานุกรมข้อมูล (Data Dictionary - 13 Tables)

### โซนที่ 1: ผู้ใช้งาน สิทธิ์การใช้งาน และรอบสอบ (4 ตาราง)

#### 1. `roles` (ข้อมูลบทบาทในระบบ)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `role_id` | `INT` | **PK** | รหัสอ้างอิงบทบาท | 
| `role_name` | `VARCHAR(30)` | `UNIQUE` | ชื่อบทบาท (`SUPER_ADMIN`, `INSTRUCTOR`, `STUDENT`) | 
| `description` | `VARCHAR(200)` | \- | คำอธิบายขอบเขตสิทธิ์ของบทบาท | 

#### 2. `users` (ข้อมูลผู้ใช้งาน)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `user_id` | `INT` | **PK** | รหัสอ้างอิงผู้ใช้ในระบบ | 
| `role_id` | `INT` | **FK** | รหัสบทบาท ($\rightarrow$ `roles.role_id`) | 
| `student_no` | `VARCHAR(20)` | \- | รหัสนิสิต (มีค่าเฉพาะนิสิต ส่วนอาจารย์/แอดมินเป็น `NULL`) | 
| `email` | `VARCHAR(100)` | `UNIQUE` | อีเมลองค์กร `@msu.ac.th` | 
| `password_hash` | `VARCHAR(255)` | \- | รหัสผ่านที่เข้ารหัส (`NULL` กรณีล็อกอินผ่าน Google OAuth อย่างเดียว) | 
| `google_sub` | `VARCHAR(100)` | `UNIQUE` | รหัสอ้างอิงบัญชี Google OAuth | 
| `fullname` | `VARCHAR(150)` | \- | ชื่อ-นามสกุลผู้ใช้งาน | 
| `status` | `VARCHAR(20)` | \- | สถานะบัญชี (`ACTIVE`, `SUSPENDED`) | 
| `last_login_at` | `TIMESTAMP` | \- | วันและเวลาที่เข้าสู่ระบบล่าสุด | 
| `created_at` | `TIMESTAMP` | \- | วันและเวลาที่สร้างบัญชี | 
| `updated_at` | `TIMESTAMP` | \- | วันและเวลาที่แก้ไขข้อมูลล่าสุด | 

#### 3. `exams` (ข้อมูลรอบการสอบ)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `exam_id` | `INT` | **PK** | รหัสรอบการสอบ | 
| `instructor_id` | `INT` | **FK** | รหัสอาจารย์ผู้สร้างรอบสอบ ($\rightarrow$ `users.user_id`) | 
| `title` | `VARCHAR(200)` | \- | ชื่อรอบการสอบ | 
| `description` | `TEXT` | \- | คำอธิบายรายละเอียดการสอบ | 
| `is_public` | `BOOLEAN` | \- | รูปแบบการเข้าสอบ (`TRUE` = Public ใครก็สอบได้, `FALSE` = Private เฉพาะ Whitelist) | 
| `room_code` | `VARCHAR(50)` | \- | รหัสผ่านเข้าห้องสอบ (กรณีรอบสอบแบบ Private) | 
| `opens_at` | `TIMESTAMP` | \- | วันและเวลาเปิดรับคำตอบอัตโนมัติ | 
| `closes_at` | `TIMESTAMP` | \- | วันและเวลาปิดรับคำตอบอัตโนมัติ | 
| `allow_review` | `BOOLEAN` | \- | สวิตช์เปิด-ปิดสิทธิ์ให้นิสิตดูข้อสอบและผลย้อนหลัง | 
| `leaderboard_enabled` | `BOOLEAN` | \- | สวิตช์เปิด-ปิดการแสดงตารางจัดอันดับ | 
| `status` | `VARCHAR(20)` | \- | สถานะรอบสอบ (`DRAFT`, `OPEN`, `CLOSED`, `ARCHIVED`) | 
| `created_at` | `TIMESTAMP` | \- | วันและเวลาที่สร้างรอบสอบ | 
| `updated_at` | `TIMESTAMP` | \- | วันและเวลาที่แก้ไขล่าสุด | 

#### 4. `exam_whitelists` (รายชื่อนิสิตที่มีสิทธิ์เข้าสอบในรอบ Private)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `whitelist_id` | `INT` | **PK** | รหัสรายการสิทธิ์เข้าสอบ | 
| `exam_id` | `INT` | **FK** | รหัสรอบการสอบ ($\rightarrow$ `exams.exam_id`) | 
| `student_id` | `INT` | **FK** | รหัสบัญชีนิสิต ($\rightarrow$ `users.user_id`, เป็น `NULL` ได้หากยังไม่เคยล็อกอิน) | 
| `student_email` | `VARCHAR(100)` | \- | อีเมล `@msu.ac.th` ของนิสิตที่ได้รับสิทธิ์เข้าสอบ | 
| `added_at` | `TIMESTAMP` | \- | วันและเวลาที่เพิ่มรายชื่อ | 

### โซนที่ 2: คลังโจทย์ ภาษาโปรแกรม และชุดข้อมูลทดสอบ (6 ตาราง)

#### 5. `languages` (ข้อมูลภาษาโปรแกรมมาตรฐาน)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `language_id` | `INT` | **PK** | รหัสภาษาโปรแกรม | 
| `name` | `VARCHAR(50)` | \- | ชื่อภาษา (`Python`, `C++`, `Java`, `C`) | 
| `version` | `VARCHAR(30)` | \- | เวอร์ชันมาตรฐาน (`3.12`, `C++17`, `OpenJDK 17`, `C11`) | 
| `file_extension` | `VARCHAR(10)` | \- | นามสกุลไฟล์ซอร์สโค้ด (`.py`, `.cpp`, `.java`, `.c`) | 
| `docker_image` | `VARCHAR(100)` | \- | ชื่อ Docker Image ที่ใช้รันใน Sandbox | 
| `is_active` | `BOOLEAN` | \- | สถานะเปิดใช้งานภาษาในระบบ | 

#### 6. `problems` (คลังโจทย์การเขียนโปรแกรม)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `problem_id` | `INT` | **PK** | รหัสโจทย์ปัญหา | 
| `instructor_id` | `INT` | **FK** | รหัสอาจารย์ผู้สร้างโจทย์ ($\rightarrow$ `users.user_id`) | 
| `reference_language_id` | `INT` | **FK** | ภาษาของซอร์สโค้ดเฉลย ($\rightarrow$ `languages.language_id`) | 
| `problem_code` | `VARCHAR(50)` | `UNIQUE` | รหัสโจทย์สำหรับค้นหา เช่น `WORD-COUNT-01` | 
| `title` | `VARCHAR(200)` | \- | ชื่อโจทย์ปัญหา | 
| `category` | `VARCHAR(100)` | \- | หมวดหมู่โจทย์ เช่น `Array`, `String`, `Loop` | 
| `statement` | `TEXT` | \- | คำอธิบายโจทย์และสิ่งที่ต้องส่ง | 
| `input_description` | `TEXT` | \- | คำอธิบายรูปแบบข้อมูลนำเข้า (Input Format) | 
| `output_description` | `TEXT` | \- | คำอธิบายรูปแบบผลลัพธ์ (Output Format) | 
| `max_score` | `FLOAT` | \- | คะแนนเต็มเริ่มต้นของโจทย์ข้อนี้ | 
| `time_limit_ms` | `INT` | \- | ข้อจำกัดเวลาในการรันโปรแกรม (มิลลิวินาที) | 
| `memory_limit_mb` | `INT` | \- | ข้อจำกัดหน่วยความจำ (MB) | 
| `library_policy` | `VARCHAR(30)` | \- | นโยบาย Library (`UNRESTRICTED`, `NO_LIBRARY`, `ALLOWED_ONLY`) | 
| `semantic_threshold` | `FLOAT` | \- | เกณฑ์เปอร์เซ็นต์ความเหมือนสำหรับ AI (ค่าเริ่มต้น `95.0`) | 
| `reference_solution` | `TEXT` | \- | ซอร์สโค้ดเฉลยของอาจารย์สำหรับให้ LLM เทียบตรรกะ | 
| `status` | `VARCHAR(20)` | \- | สถานะโจทย์ (`DRAFT`, `ACTIVE`, `ARCHIVED`) | 
| `created_at` | `TIMESTAMP` | \- | วันและเวลาที่สร้างโจทย์ | 
| `updated_at` | `TIMESTAMP` | \- | วันและเวลาที่แก้ไขล่าสุด | 

#### 7. `problem_languages` (ตารางเชื่อมภาษาที่โจทย์อนุญาต M:N)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `problem_lang_id` | `INT` | **PK** | รหัสรายการภาษาที่อนุญาต | 
| `problem_id` | `INT` | **FK** | รหัสโจทย์ ($\rightarrow$ `problems.problem_id`) | 
| `language_id` | `INT` | **FK** | รหัสภาษาที่อนุญาต ($\rightarrow$ `languages.language_id`) | 

#### 8. `problem_libraries` (เงื่อนไขรายการ Library ของโจทย์)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `problem_lib_id` | `INT` | **PK** | รหัสรายการเงื่อนไข Library | 
| `problem_id` | `INT` | **FK** | รหัสโจทย์ ($\rightarrow$ `problems.problem_id`) | 
| `library_name` | `VARCHAR(100)` | \- | ชื่อ Library / Package / Header (เช่น `math`, `numpy`) | 
| `rule_type` | `VARCHAR(20)` | \- | ประเภทเงื่อนไข (`ALLOWED`, `FORBIDDEN`) | 

#### 9. `exam_problems` (ตารางเชื่อมจัดชุดโจทย์เข้าสู่รอบสอบ M:N)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `exam_problem_id` | `INT` | **PK** | รหัสรายการโจทย์ในรอบสอบ | 
| `exam_id` | `INT` | **FK** | รหัสรอบการสอบ ($\rightarrow$ `exams.exam_id`) | 
| `problem_id` | `INT` | **FK** | รหัสโจทย์จากคลัง ($\rightarrow$ `problems.problem_id`) | 
| `assigned_score` | `FLOAT` | \- | คะแนนเต็มของข้อนี้ในรอบสอบนั้น | 
| `order_no` | `INT` | \- | ลำดับข้อสอบในรอบนั้น | 

#### 10. `test_cases` (ชุดข้อมูลทดสอบของแต่ละโจทย์)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `test_case_id` | `INT` | **PK** | รหัสชุดข้อมูลทดสอบ | 
| `problem_id` | `INT` | **FK** | รหัสโจทย์ ($\rightarrow$ `problems.problem_id`) | 
| `input_data` | `TEXT` | \- | ข้อมูลนำเข้า (Standard Input) | 
| `expected_output` | `TEXT` | \- | ผลลัพธ์ที่ถูกต้อง (Expected Output) | 
| `is_public` | `BOOLEAN` | \- | ประเภท (`TRUE` = Public Test Case, `FALSE` = Hidden Test Case) | 
| `score_weight` | `FLOAT` | \- | น้ำหนักคะแนนของชุดทดสอบนี้ | 
| `order_no` | `INT` | \- | ลำดับชุดข้อมูลทดสอบ | 

### โซนที่ 3: การส่งคำตอบ และผลการตรวจประเมินด้วย AI (3 ตาราง)

#### 11. `submissions` (ประวัติการส่งคำตอบของนิสิต)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `submission_id` | `INT` | **PK** | รหัสการส่งคำตอบ | 
| `exam_problem_id` | `INT` | **FK** | อ้างอิงโจทย์ในรอบสอบ ($\rightarrow$ `exam_problems.exam_problem_id`) | 
| `student_id` | `INT` | **FK** | นิสิตผู้ส่งคำตอบ ($\rightarrow$ `users.user_id`) | 
| `language_id` | `INT` | **FK** | ภาษาโปรแกรมที่เลือกใช้ ($\rightarrow$ `languages.language_id`) | 
| `attempt_no` | `INT` | \- | ครั้งที่ส่งของข้อนั้น | 
| `source_code` | `TEXT` | \- | ซอร์สโค้ดที่นิสิตส่งเข้าตรวจ | 
| `status` | `VARCHAR(20)` | \- | สถานะผลการตรวจรวม (`PENDING`, `AC`, `WA`, `RE`, `CE`) | 
| `passed_cases` | `INT` | \- | จำนวน Test Case ที่ผ่าน | 
| `total_cases` | `INT` | \- | จำนวน Test Case ทั้งหมด | 
| `runtime_ms` | `INT` | \- | เวลาประมวลผลรวม (มิลลิวินาที) | 
| `memory_kb` | `INT` | \- | หน่วยความจำสูงสุดที่ใช้ (KB) | 
| `error_message` | `TEXT` | \- | ข้อความแจ้งเตือนกรณี Compilation / Runtime Error | 
| `submitted_at` | `TIMESTAMP` | \- | วันและเวลาที่กดส่งคำตอบ | 

#### 12. `submission_test_results` (ผลรันแยกทีละ Test Case)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `test_result_id` | `INT` | **PK** | รหัสผลรันราย Test Case | 
| `submission_id` | `INT` | **FK** | อ้างอิงการส่งคำตอบ ($\rightarrow$ `submissions.submission_id`) | 
| `test_case_id` | `INT` | **FK** | อ้างอิงชุดข้อมูลทดสอบ ($\rightarrow$ `test_cases.test_case_id`) | 
| `verdict` | `VARCHAR(20)` | \- | สถานะของเคสนี้ (`AC`, `WA`, `RE`, `TLE`) | 
| `actual_output` | `TEXT` | \- | ผลลัพธ์จริงที่โปรแกรมทำงานได้ | 
| `is_exact_match` | `BOOLEAN` | \- | ผ่านการเปรียบเทียบแบบ Exact Match หรือไม่ | 
| `semantic_score` | `FLOAT` | \- | เปอร์เซ็นต์ความเหมือนเชิงความหมาย (กรณีส่งตรวจ LLM) | 
| `runtime_ms` | `INT` | \- | เวลาประมวลผลในเคสนี้ (มิลลิวินาที) | 
| `memory_kb` | `INT` | \- | หน่วยความจำที่ใช้ในเคสนี้ (KB) | 

#### 13. `evaluation_results` (ผลการวิเคราะห์ตรรกะและคะแนนจาก DeepSeek LLM)

| คอลัมน์ | ชนิดข้อมูล | คีย์ | คำอธิบาย | 
| ----- | ----- | ----- | ----- | 
| `evaluation_id` | `INT` | **PK** | รหัสผลการประเมินเชิงลึก | 
| `submission_id` | `INT` | **FK** | อ้างอิงการส่งคำตอบ ($\rightarrow$ `submissions.submission_id`, `UNIQUE`) | 
| `evaluation_method` | `VARCHAR(30)` | \- | วิธีตัดสินผล (`EXACT_MATCH`, `LLM_SEMANTIC`, `FAILED`) | 
| `library_compliant` | `BOOLEAN` | \- | ปฏิบัติตามเงื่อนไข Library ของโจทย์หรือไม่ | 
| `logic_similarity` | `FLOAT` | \- | ความสอดคล้องของตรรกะเทียบกับโค้ดเฉลย (%) | 
| `code_quality_score` | `FLOAT` | \- | คะแนนคุณภาพโค้ดและความซับซ้อนที่ประเมินโดย LLM | 
| `final_score` | `FLOAT` | \- | คะแนนสุทธิที่ได้ในข้อนี้ | 
| `ai_feedback` | `TEXT` | \- | คำอธิบายและข้อเสนอแนะจาก DeepSeek LLM | 
| `evaluated_at` | `TIMESTAMP` | \- | วันและเวลาที่ประเมินเสร็จสิ้น | 

## 7. สรุปความสัมพันธ์ระหว่างตาราง (Entity Relationships - 18 Paths)

 1. `roles` (`||`) $\xrightarrow{\text{assigned\_to}}$ `users` (`o<`) — 1 บทบาท กำหนดให้ผู้ใช้ได้หลายคน (ผู้ใช้ 1 คน มีได้ 1 บทบาท)

 2. `users` (`||`) $\xrightarrow{\text{creates}}$ `exams` (`o<`) — อาจารย์ 1 คน สร้างรอบสอบได้หลายรอบ

 3. `users` (`||`) $\xrightarrow{\text{creates}}$ `problems` (`o<`) — อาจารย์ 1 คน สร้างโจทย์ในคลังได้หลายข้อ

 4. `exams` (`||`) $\xrightarrow{\text{has}}$ `exam_whitelists` (`o<`) — รอบสอบ 1 รอบ มีรายชื่อผู้มีสิทธิ์สอบได้หลายคน

 5. `users` (`|o`) $\xrightarrow{\text{listed\_in}}$ `exam_whitelists` (`o<`) — นิสิต 1 คน มีชื่ออยู่ในสิทธิ์สอบได้หลายรอบ

 6. `languages` (`||`) $\xrightarrow{\text{used\_as\_ref\_in}}$ `problems` (`o<`) — 1 ภาษา ถูกใช้เขียนโค้ดเฉลยได้หลายโจทย์

 7. `problems` (`||`) $\xrightarrow{\text{allows}}$ `problem_languages` (`o<`) — โจทย์ 1 ข้อ อนุญาตภาษาโปรแกรมได้หลายภาษา

 8. `languages` (`||`) $\xrightarrow{\text{supported\_in}}$ `problem_languages` (`o<`) — 1 ภาษา ถูกอนุญาตให้ใช้ในหลายโจทย์

 9. `problems` (`||`) $\xrightarrow{\text{restricts}}$ `problem_libraries` (`o<`) — โจทย์ 1 ข้อ กำหนดเงื่อนไข Library ได้หลายรายการ

10. `exams` (`||`) $\xrightarrow{\text{contains}}$ `exam_problems` (`o<`) — รอบสอบ 1 รอบ บรรจุโจทย์ได้หลายข้อ

11. `problems` (`||`) $\xrightarrow{\text{assigned\_to}}$ `exam_problems` (`o<`) — โจทย์ 1 ข้อ ถูกนำไปจัดลงรอบสอบได้หลายรอบ

12. `problems` (`||`) $\xrightarrow{\text{has}}$ `test_cases` (`o<`) — โจทย์ 1 ข้อ มีชุดข้อมูลทดสอบได้หลายชุด

13. `exam_problems` (`||`) $\xrightarrow{\text{receives}}$ `submissions` (`o<`) — โจทย์ในรอบสอบ 1 ข้อ มีการส่งคำตอบได้หลายครั้ง

14. `users` (`||`) $\xrightarrow{\text{submits}}$ `submissions` (`o<`) — นิสิต 1 คน ส่งคำตอบได้หลายครั้ง

15. `languages` (`||`) $\xrightarrow{\text{written\_in}}$ `submissions` (`o<`) — 1 ภาษา ถูกใช้เขียนส่งคำตอบได้หลายครั้ง

16. `submissions` (`||`) $\xrightarrow{\text{produces}}$ `submission_test_results` (`o<`) — การส่งคำตอบ 1 ครั้ง ได้ผลลัพธ์แยกตามจำนวน Test Case

17. `test_cases` (`||`) $\xrightarrow{\text{tested\_in}}$ `submission_test_results` (`o<`) — ชุดทดสอบ 1 ชุด ถูกนำไปใช้ตรวจการส่งคำตอบได้หลายครั้ง

18. `submissions` (`||`) $\xrightarrow{\text{evaluated\_as}}$ `evaluation_results` (`|o`) — การส่งคำตอบ 1 ครั้ง มีผลการประเมินเชิงลึกจาก AI ได้ 1 ชุด