# สถานะโครงการ IPASS, สิ่งที่ยังขาด และแผนย้าย Backend สู่ FastAPI

> **อัปเดตล่าสุด:** 22 ธันวาคม 2569 (อ้างอิงจากโค้ดจริงใน repository และข้อกำหนดใน [ipass_docs.md](./ipass_docs.md))  
> **วัตถุประสงค์:** สรุปความคืบหน้าของระบบ IPASS อย่างตรงไปตรงมา แยกชัดเจนระหว่าง **สิ่งที่ทำเสร็จแล้ว**, **สิ่งที่ยังขาดตามเอกสารข้อกำหนด**, และ **แผนการย้าย Backend ไปใช้ FastAPI (Python)** เพื่อให้โครงสร้างระบบตรงกับเอกสารโครงการ

---

## 1. ภาพรวมความคืบหน้าปัจจุบัน

```mermaid
flowchart LR
  subgraph FE["Frontend (Next.js 16 + React 19)"]
    UI["Login / Home / Dashboard / Exam (Monaco Editor)"]
  end

  subgraph NOW["Backend ปัจจุบัน (Next.js Route Handlers + Server Actions)"]
    AUTH["NextAuth v4 (Credentials + Google SSO)"]
    QUEUE["In-Memory Queue + Async Grading Jobs"]
    RUNNER["Docker Runner (1 Container / Submission)"]
    LLM["OpenAI-compatible LLM Review"]
  end

  subgraph DB["Supabase PostgreSQL (15 Tables)"]
    PG["15 Tables + ipass_classroom_v1 RPC"]
  end

  UI --> AUTH --> PG
  UI --> QUEUE --> RUNNER
  QUEUE --> LLM
  QUEUE --> PG
```

**สถานะโดยรวม:** แกนหลักของการจัดสอบ (สร้างวิชา → สร้างโจทย์ → อนุมัติรอบสอบ → นิสิตเข้าสอบด้วย Monaco Editor → รัน Docker Sandbox → ประเมินด้วย Hybrid AI → บันทึกผลและ Export Excel) **ทำงานได้จริงครบวงจรแล้ว** แต่ยังมีฟีเจอร์เสริมบางส่วนตาม [ipass_docs.md](./ipass_docs.md) ที่ยังไม่ได้ทำ และส่วน Backend ปัจจุบันยังรันอยู่ใน Next.js (ยังไม่แยกเป็น FastAPI)

---

## 2. สิ่งที่ทำเสร็จและใช้งานได้จริงแล้ว (Implemented)

### 2.1 ฐานข้อมูล (Database — 100% ตรงตาม ER Diagram)
- โครงสร้าง PostgreSQL / Supabase ครบทั้ง **15 ตาราง**, PK/FK, `UNIQUE`, `CHECK`, Performance Indexes และ Seed Data (`roles` 3 บทบาท, `languages` 4 ภาษา) ตาม [database/schema.sql](../database/schema.sql) และ [database/er_diagram_ipass.md](../database/er_diagram_ipass.md)
- Migration ครบชุดใน [database/migrations/](../database/migrations) (`0001`–`0004`) และสคริปต์สร้าง RPC (`npm run sql:classroom`)

### 2.2 การยืนยันตัวตนและสิทธิ์พื้นฐาน (Authentication & RBAC)
- สมัครสมาชิกนิสิต (`POST /api/register`) ด้วยรหัสนิสิต, อีเมล `@msu.ac.th`, ชื่อ-นามสกุล และรหัสผ่านเข้ารหัสด้วย `bcrypt`
- เข้าสู่ระบบด้วยรหัสนิสิตหรืออีเมล + รหัสผ่าน และ **Google OAuth 2.0 SSO** (จำกัดโดเมน `@msu.ac.th`, เช็กสถานะ `ACTIVE`, ผูก `google_sub`) ใน [auth.ts](../auth.ts)
- ป้องกันหน้าเว็บตามบทบาท (`STUDENT` → `/home`, `/exam`; `INSTRUCTOR` → `/dashboard`)

### 2.3 ฝั่งอาจารย์ผู้สอน (`/dashboard`)
- จัดการรายวิชา (`courses`), เพิ่ม/ลบนิสิตในรายวิชา (`user_courses`) และสร้างรหัสเข้าร่วมวิชา
- จัดการคลังโจทย์ (`problems`), เลือกภาษาที่อนุญาต (`problem_languages`), กฎควบคุม Library (`UNRESTRICTED`, `NO_LIBRARY`, `STANDARD_ONLY` + `problem_libraries`), โค้ดเฉลย (`reference_solution`), เกณฑ์ `semantic_threshold`, และชุดทดสอบ Public/Hidden (`test_cases`)
- สร้างรอบสอบ (`exams`), จัดชุดโจทย์และคะแนน (`exam_problems`), จัดการ Whitelist (`exam_whitelists`), กดอนุมัติเผยแพร่ (`is_approved`), และควบคุมสถานะ `DRAFT` / `OPEN` / `CLOSED`
- ดูผลสอบรายบุคคล/รายข้อ ค้นหานิสิต และ **ส่งออกผลคะแนนเป็นไฟล์ Excel (`.xlsx`)** ใน [app/dashboard/report.tsx](../app/dashboard/report.tsx)

### 2.4 ฝั่งนิสิตและหน้าห้องสอบ (`/home`, `/exam`)
- ดูรายวิชาที่สังกัด เข้าร่วมรายวิชาด้วยรหัส (`POST /api/courses/join`) และดูรอบสอบที่ผ่านการอนุมัติแล้ว
- หน้าทำข้อสอบ Split-Screen พร้อม **Monaco Editor แบบ Self-Hosted** (`public/monaco/vs` ไม่ง้อ CDN ภายนอก ใช้งานได้แม้ห้องสอบปิดเน็ตนอก) ใน [app/exam/code-editor.tsx](../app/exam/code-editor.tsx) และ [scripts/copy-monaco.cjs](../scripts/copy-monaco.cjs)
- ฟีเจอร์ใน Editor: ธีม `ipass-dark`, เลื่อนขึ้น-ลง/ซ้าย-ขวา, ซูมได้ 3 วิธี (`Ctrl + Scroll`, `Ctrl + +/-/0`, ปุ่ม `A− / px / A+`), จัดรูปแบบโค้ดบนเบราว์เซอร์ (Ruff / Clang-Format)
- **เปลี่ยนภาษาโปรแกรมแล้วโค้ดไม่หาย** และ **บันทึกโค้ดร่าง ภาษาที่เลือก และข้อล่าสุดลง `localStorage` แยกตาม `studentId`** (กด F5 รีเฟรชหน้าแล้วโค้ดไม่หาย และปลอดภัยกับเครื่องแล็บที่ใช้ร่วมกัน)
- **ทำและส่งหลายข้อพร้อมกันได้:** ส่งข้อ 1 แล้วสลับ dropdown ไปทำ/ส่งข้อ 2 ได้ทันที ผลคะแนนอัปเดตกลับตรงข้อเอง
- ป้องกันข้อมูลรั่วไหล: ฝั่งนิสิตได้รับเฉพาะ Public Test Cases ไม่ส่ง Hidden `expected_output` และไม่ส่ง `reference_solution` ไปที่เบราว์เซอร์

### 2.5 ระบบตรวจคำตอบอัตโนมัติ (Docker Sandbox + Hybrid AI Grading)
- **Batch 1 Container ต่อ 1 การส่ง** ใน [lib/docker-runner.ts](../lib/docker-runner.ts): คอมไพล์ 1 ครั้งแล้วรันครบทุก Test Case ทีละเคสใน sandbox แยกส่วน (`--network=none`, `--read-only`, `--cap-drop=ALL`, `--user=10001:10001`, `--memory`, `--pids-limit=64`, แยก `/tmp/run_<n>` แล้วลบทิ้งทันที) รองรับครบ 4 ภาษา (`Python 3`, `C11`, `C++17`, `Java 17`)
- **รองรับผู้สอบพร้อมกัน 50 คน:**
  - คิวจำกัดโหลดแยก 3 คิว ปรับผ่าน `.env` (`RUNNER_MAX_CONCURRENT`, `RUNNER_DRY_RUN_MAX_CONCURRENT`, `LLM_MAX_CONCURRENT`) ใน [lib/concurrency-queue.ts](../lib/concurrency-queue.ts)
  - ส่งคำตอบแบบ Asynchronous (`POST /api/exam/run` ตอบ `202 Accepted` + โพลสถานะผ่าน `GET /api/exam/status`) ใน [lib/grading-jobs.ts](../lib/grading-jobs.ts)
  - Compile Error (`CE`) บันทึกผลและแสดง `stderr` ทันทีโดยไม่ส่งเปลืองคิว LLM
  - LLM Auto-Retry เมื่อเกิด HTTP `429`/`500`/`502`/`503`/`504` หรือ timeout
- **Hybrid AI Evaluation** ใน [app/api/exam/run/review.ts](../app/api/exam/run/review.ts):
  - ประเมินทั้ง `logic_similarity`, `semantic_similarity` (เช่น ผลลัพธ์ `10, 20, 30,` เทียบเฉลย `10, 20, 30` ได้ `95%` ผ่านเกณฑ์ แต่ตัวเลขผิดจริงถูกปัดตก) และตรวจ `library_compliant` (เช่น จับ `<sys/queue.h>` ได้แม้ output ถูก 100%)

### 2.6 การทดสอบและ CI/CD
- ชุดทดสอบอัตโนมัติ [classroom.test.cjs](../classroom.test.cjs) ครอบคลุม 7 User Journeys + 50-user concurrent load test
- GitHub Actions CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)): Lint, Typecheck, Tests, SQL bundle check, Production Build, และ Build + ทดสอบ Docker Runner จริงทั้ง 4 ภาษา

---

## 3. สิ่งที่ยังขาดเมื่อเทียบกับเอกสารข้อกำหนด (`ipass_docs.md`)

| ลำดับ | รายการที่ยังขาด | อ้างอิงใน `ipass_docs.md` | สถานะปัจจุบัน | ความสำคัญ |
| :---: | :--- | :--- | :--- | :---: |
| 1 | **ย้าย Backend ไปเป็น FastAPI (Python)** | หัวข้อ 1.2 (Tech Stack) | Backend ทั้งหมดยังอยู่ใน Next.js + Supabase RPC | **สูงมาก** (ให้ตรงเอกสาร) |
| 2 | **หน้าผู้ดูแลระบบ (`SUPER_ADMIN` Console)** — จัดการผู้ใช้, เปลี่ยน Role, ระงับบัญชี, ดูสถานะ Docker/LLM Queue | หัวข้อ 1.3, 2.6, 3.3 | มี Role ใน DB แล้ว แต่ยังไม่มีหน้า `/admin` และ API | **สูง** |
| 3 | **บันทึกและแสดง `ai_feedback` + `code_quality_score`** และส่ง `reference_solution` ให้ LLM เปรียบเทียบตรรกะ | หัวข้อ 1.1, 2.5, 4.1 (`evaluation_results`) | มีคอลัมน์ใน DB แล้ว แต่ `review.ts` และ RPC ยังไม่เก็บฟิลด์นี้ | **สูง** |
| 4 | **หน้าทบทวนผลหลังสอบ (`allow_review`)** — ให้นิสิตดูโค้ดที่ส่ง ผลรายเคส และ `ai_feedback` ย้อนหลัง | หัวข้อ 2.6, 3.2 | เก็บ flag `allow_review` ใน DB แล้ว แต่ยังไม่มีหน้า Review ฝั่งนิสิต | **สูง** |
| 5 | **ตารางอันดับคะแนน (`leaderboard_enabled`)** — เรียงตามคะแนนรวมและ `runtime_ms` | หัวข้อ 2.6, 3.2 | เก็บ flag `leaderboard_enabled` ใน DB แล้ว แต่ยังไม่มีหน้า/API Leaderboard | **กลาง** |
| 6 | **ตรวจสอบรหัสเข้าห้องสอบ (`room_code`)** ตอนนิสิตกดเข้าสอบ | หัวข้อ 2.2, 3.2 | อาจารย์กรอก `room_code` ได้แล้ว แต่ฝั่งนิสิตยังไม่บังคับกรอกตรวจก่อนเข้า `/exam` | **กลาง** |
| 7 | **Dry Run ด้วย Custom Input** — กล่องให้นิสิตพิมพ์ Input ทดลองรันเอง | หัวข้อ 2.4 | ปัจจุบันรันทดสอบได้เฉพาะ Public Test Cases | **กลาง** |
| 8 | **เก็บ `memory_kb` จริงจากการรันใน Docker** | หัวข้อ 2.5, 4.1 (`submissions`) | เก็บเฉพาะ `runtime_ms` (คอลัมน์ `memory_kb` ยังเป็น `NULL`) | **กลาง** |
| 9 | **คิวงานทนทาน (Persistent Queue) + ปุ่ม Re-grade งาน `PENDING`** | หัวข้อ 2.4, 5.3 | คิวยังอยู่ใน RAM; ถ้ารีสตาร์ทเซิร์ฟเวอร์งานจะค้าง `PENDING` และยังกดตรวจซ้ำไม่ได้ | **กลาง** |
| 10 | **กราฟสถิติอาจารย์ (Instructor Analytics) & Export Google Sheets** | หัวข้อ 2.6 | ปัจจุบันมีตารางคะแนน + ค่าเฉลี่ย + Export `.xlsx` แล้ว (ยังไม่มีกราฟ/Google Sheets) | **ต่ำ (เสริม)** |
| 11 | **ผูก `exam_whitelists.student_id` อัตโนมัติตอนนิสิตสมัครใหม่ภายหลัง** | หัวข้อ 2.1 | เช็กด้วยอีเมลทำงานแล้ว แต่ควรอัปเดต `student_id` ย้อนหลังตอน register ด้วย | **ต่ำ** |
| 12 | **อัปเดตเอกสาร [docs/classroom.md](./classroom.md)** | เอกสารประกอบ | ยังมีข้อความเดิมว่าโค้ดหายเมื่อรีเฟรชหน้า (ปัจจุบันแก้เป็น `localStorage` แล้ว) | **ต่ำ** |

---

## 4. แผนการย้าย Backend ไปใช้ FastAPI (Python)

เพื่อให้ระบบตรงตามสถาปัตยกรรมใน [ipass_docs.md](./ipass_docs.md) โดย **ไม่พังของเดิมที่ทำงานได้แล้ว** แนะนำให้ย้ายแบบ **Strangler Pattern (ค่อยๆ ย้ายทีละส่วนจากแกนตรวจคำตอบก่อน)** ดังนี้ครับ

### 4.1 สถาปัตยกรรมเป้าหมาย (Next.js Frontend + FastAPI Backend)

```mermaid
flowchart LR
  subgraph FE["Next.js (Frontend + BFF Auth)"]
    PAGES["/login /register /home /exam /dashboard /admin"]
    NEXTAUTH["NextAuth v4 (Google SSO + Session Cookie)"]
  end

  subgraph BE["FastAPI Backend (Python 3.12 + Uvicorn)"]
    API["REST API (/api/v1/...) + RBAC Dependency"]
    WORKER["Async Grading Queue (asyncio.Semaphore / DB-backed)"]
    DOCKER["Docker Sandbox Service (reuse SANDBOX_HARNESS_SCRIPT)"]
    AI["LLM Grading Service (httpx + Pydantic Validation + Retry)"]
  end

  subgraph INFRA["Infrastructure"]
    PG["PostgreSQL / Supabase (15 Tables เดิม)"]
    DOCK["Docker Engine (ipass-runner:local เดิม)"]
    LLM["Local / University LLM (Ollama / Spark LLM)"]
  end

  PAGES --> NEXTAUTH
  PAGES -->|"Signed JWT / Bearer Token"| API
  API --> PG
  API --> WORKER
  WORKER --> DOCKER --> DOCK
  WORKER --> AI --> LLM
  WORKER --> PG
```

### 4.2 โครงสร้างโฟลเดอร์แนะนำสำหรับ `backend/` (FastAPI)

```text
ipass/
├── app/                      # Next.js Frontend (คงหน้า UI + Monaco Editor เดิมทั้งหมด)
├── runner/                   # Dockerfile ของ Sandbox (ใช้ของเดิม 100% ไม่ต้องแก้)
├── database/                 # schema.sql + migrations (ใช้ 15 ตารางเดิม 100%)
└── backend/                  # โปรเจกต์ FastAPI ใหม่
    ├── pyproject.toml        # fastapi, uvicorn, pydantic-settings, asyncpg/psycopg, httpx, bcrypt, pyjwt
    ├── app/
    │   ├── main.py           # FastAPI app, CORS, Lifespan (start/stop worker pool)
    │   ├── config.py         # อ่าน .env (DATABASE_URL, LLM_*, RUNNER_MAX_CONCURRENT, ...)
    │   ├── db.py             # Connection Pool ต่อ PostgreSQL / Supabase โดยตรง
    │   ├── security.py       # ตรวจ JWT + RBAC (require_student, require_instructor, require_admin)
    │   ├── routers/
    │   │   ├── auth.py       # /api/v1/auth/register, /login, /google
    │   │   ├── courses.py    # /api/v1/courses (CRUD + join + roster)
    │   │   ├── problems.py   # /api/v1/problems (CRUD + test_cases + libraries)
    │   │   ├── exams.py      # /api/v1/exams (CRUD + approve + room_code + leaderboard + review)
    │   │   ├── submissions.py# /api/v1/submissions/dry-run, /submit (202), /status, /regrade
    │   │   └── admin.py      # /api/v1/admin/users, /health (Docker + LLM + Queue metrics)
    │   └── services/
    │       ├── docker_runner.py  # ย้ายจาก lib/docker-runner.ts (นำ SANDBOX_HARNESS_SCRIPT มาใช้ต่อทันที)
    │       ├── llm_grader.py     # ย้ายจาก app/api/exam/run/review.ts + เพิ่ม ai_feedback & code_quality_score
    │       └── grading_queue.py  # คิว Async Worker + กู้คืนงาน PENDING จาก DB เมื่อรีสตาร์ท
    └── tests/
        └── test_grading_load.py  # pytest จำลอง 50 concurrent students + RBAC + hidden case isolation
```

### 4.3 แผนลงมือทำทีละเฟส (Phased Migration Plan)

#### เฟส 1: วางโครง FastAPI + ย้ายระบบตรวจคำตอบ (Grading Engine) ก่อน *(คุ้มค่าและลดความเสี่ยงที่สุด)*
- **สิ่งที่ทำ:**
  - สร้าง `backend/` ด้วย FastAPI + เชื่อมต่อ PostgreSQL/Supabase (`DATABASE_URL`)
  - ย้าย [lib/docker-runner.ts](../lib/docker-runner.ts), [lib/concurrency-queue.ts](../lib/concurrency-queue.ts), [lib/grading-jobs.ts](../lib/grading-jobs.ts) และ [app/api/exam/run/review.ts](../app/api/exam/run/review.ts) ไปเป็น Python service ใน FastAPI
  - **ข้อได้เปรียบ:** สคริปต์ `SANDBOX_HARNESS_SCRIPT` เขียนเป็น Python อยู่แล้ว นำไปใช้ต่อได้ทันที และเพิ่มการวัด `memory_kb` (จาก `resource.getrusage`) + ส่ง `reference_solution` ให้ LLM + บันทึก `ai_feedback` และ `code_quality_score` ไปพร้อมกันได้เลย
  - เพิ่ม Custom Input Dry Run และระบบกู้คืนงาน `PENDING` จากตาราง `submissions` + ปุ่ม Re-grade
  - ฝั่ง Next.js แค่เปลี่ยน [app/api/exam/run/route.ts](../app/api/exam/run/route.ts) และ [app/api/exam/status/route.ts](../app/api/exam/status/route.ts) ให้ forward ไปเรียก FastAPI พร้อมแนบ signed JWT จาก session
- **เกณฑ์ผ่านเฟส 1:** ส่งข้อสอบจากหน้าเว็บเดิมผ่าน FastAPI → Docker → LLM → บันทึกผลครบ 50 concurrent users โดย UI ไม่พัง

#### เฟส 2: ย้าย Auth + Classroom CRUD (Courses / Problems / Exams / Reports)
- **สิ่งที่ทำ:**
  - สร้าง Endpoints `/api/v1/auth/*`, `/api/v1/courses/*`, `/api/v1/problems/*`, `/api/v1/exams/*` ใน FastAPI (ใช้ SQL/SQLAlchemy ตรงกับ 15 ตาราง แทน `ipass_classroom_v1` RPC)
  - ให้ NextAuth ใน Next.js ทำหน้าที่รับ Google OAuth & เก็บ Session Cookie แล้วออก/แลก JWT ส่งให้ FastAPI (หรือเรียก FastAPI จาก Server Actions/Route Handlers ของ Next.js)
  - เพิ่มการตรวจสอบ `room_code` ตอนนิสิตเข้าสอบ และผูก `exam_whitelists.student_id` อัตโนมัติตอนสมัครสมาชิก
- **เกณฑ์ผ่านเฟส 2:** อาจารย์สร้างวิชา/โจทย์/รอบสอบ และนิสิตเข้าสอบผ่าน FastAPI ทั้งหมดโดยไม่ต้องพึ่ง `classroom_rpc.sql.in`

#### เฟส 3: เก็บฟีเจอร์ที่ยังขาดให้ครบ 100% ตาม `ipass_docs.md`
- **สิ่งที่ทำ:**
  - **หน้า `SUPER_ADMIN` (`/admin`):** จัดการผู้ใช้ทั้งหมด ปรับ Role (`STUDENT` / `INSTRUCTOR` / `SUPER_ADMIN`), ระงับ/ปลดระงับบัญชี, และหน้า System Health Monitor (จำนวน container ที่กำลังรัน, คิว Docker, คิว LLM, สถานะ LLM Server)
  - **Leaderboard (`/home/courses/[sectionId]/exams/[examId]/leaderboard`):** แสดงอันดับเมื่อ `leaderboard_enabled = TRUE`
  - **Post-Exam Review:** ให้นิสิตดูโค้ดที่ส่ง, ผลตรวจ, คะแนนแต่ละด้าน และ `ai_feedback` เมื่อ `allow_review = TRUE`
  - **Instructor Analytics:** เพิ่มกราฟสรุปสถิติรายข้อใน `/dashboard` + ปุ่ม Re-grade สำหรับรายการ `PENDING`
  - อัปเดต [docs/classroom.md](./classroom.md) และ [.github/workflows/ci.yml](../.github/workflows/ci.yml) ให้เพิ่ม job รัน `pytest` ของ FastAPI ด้วย

---

## 5. ข้อควรระวังสำคัญก่อนเริ่มย้ายไป FastAPI

1. **รักษา Contract ของฐานข้อมูล 15 ตารางเดิมไว้ทั้งหมด:** ไม่ต้องแก้ Schema ใหม่ เพราะ `database/schema.sql` รองรับทุกฟีเจอร์ในเฟส 1–3 (`ai_feedback`, `code_quality_score`, `memory_kb`, `room_code`, `allow_review`, `leaderboard_enabled`, `SUPER_ADMIN`) ครบอยู่แล้ว
2. **อย่าปล่อยให้ Frontend เรียก FastAPI โดยไม่ตรวจ JWT/RBAC:** ทุก Endpoint ใน FastAPI ต้องตรวจลายเซ็น Token และเช็ก `role` + ความเป็นเจ้าของข้อมูล (เช่น นิสิตดูได้เฉพาะ submission ของตัวเอง และห้ามส่ง Hidden Test Cases หรือ `reference_solution` กลับให้ client)
3. **การ Deploy จริง 50 คน:** ใช้ **Uvicorn 1 worker + `asyncio.Semaphore`** (หรือแยก Worker Process 1 ตัวอ่านงานจาก DB) เพื่อให้ตัวนับคิว `RUNNER_MAX_CONCURRENT` และ `LLM_MAX_CONCURRENT` แชร์ร่วมกันจริงทั้งระบบ (หากเปิด Uvicorn 4 workers โดยใช้ Semaphore ใน RAM จะกลายเป็น 4 × limit!)
4. **ตั้งค่า `LLM_MAX_CONCURRENT` ให้เหมาะกับเซิร์ฟเวอร์ LLM:** จากการทดสอบจริงกับ `spark-llm.csmsu.net` (`qwen3.6-35b-a3b`) แนะนำตั้ง `LLM_MAX_CONCURRENT=2` ถึง `3` เพื่อไม่ให้ชน rate/concurrency limit ของเซิร์ฟเวอร์ปลายทาง
