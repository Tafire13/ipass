# IPASS Backend Architecture & Tech Stack (`backend/`)

> เอกสารบันทึกการออกแบบโครงสร้าง Backend ฝั่ง **FastAPI (Python)** สำหรับโครงการ **IPASS** เพื่อใช้อ้างอิงระหว่างพัฒนาและเขียนรายงานโครงการ (บทที่ 3 System Design)

---

## 1. สถาปัตยกรรมระบบ (Architecture)

- **ภาพรวมทั้งโครงการ:** **Monorepo + Decoupled Frontend–Backend (BFF Pattern)**
  - **Frontend + Session (Next.js 16 + NextAuth v4):** แสดงผลหน้าจอ (`/login`, `/register`, `/home`, `/dashboard`, `/exam` + Monaco Editor), จัดการ Google OAuth 2.0 SSO และแนบ signed JWT ส่งต่อคำขอไปยัง FastAPI
  - **Backend API (`backend/` — FastAPI):** จัดการ Business Logic, RBAC, ฐานข้อมูล PostgreSQL / Supabase (15 ตารางตาม [database/schema.sql](../database/schema.sql)), Docker Sandbox Runner, คิวตรวจคำตอบแบบ Asynchronous และ Hybrid AI Grading
- **สถาปัตยกรรมภายใน FastAPI:** **Layered Architecture** (ไหลทางเดียวจากบนลงล่าง)

```mermaid
flowchart TD
  REQ["HTTP Request (จาก Next.js BFF พร้อม Bearer JWT)"]
  SEC["security.py (ตรวจ JWT + RBAC ด้วย Depends)"]
  ROUTER["1. Router Layer — app/routers/ (เทียบเท่า Controller)"]
  SCHEMA["schemas/ (Pydantic DTO ตรวจ Input & กรอง Output)"]
  SERVICE["2. Service Layer — app/services/ (Business Logic, Queue, Docker, LLM)"]
  REPO["3. Repository Layer — app/repositories/ (SQLAlchemy 2.0 Queries)"]
  MODEL["models/tables.py (ORM Models 15 ตาราง เจนด้วย sqlacodegen)"]
  DB[("Supabase PostgreSQL (15 Tables)")]

  REQ --> SEC --> ROUTER
  ROUTER <--> SCHEMA
  ROUTER --> SERVICE --> REPO --> MODEL --> DB
```

### กฎการแบ่งหน้าที่ของแต่ละชั้น
1. **`routers/`** *(เทียบเท่า `controllers/` ใน Go/Spring/Express)* — รับ HTTP Request, ตรวจสิทธิ์ผ่าน `Depends(...)`, เรียก `services/`, และคืน Response ตาม Pydantic Schema (ไม่เขียน SQL หรือ Business Logic ยาว ๆ ใน Router)
2. **`schemas/`** — นิยาม DTO ขาเข้า/ขาออกด้วย **Pydantic v2** (`from_attributes=True`) เพื่อ validate ข้อมูลและป้องกันไม่ให้ฟิลด์ลับ (`password_hash`, `reference_solution`, Hidden Test Cases) หลุดออกไปกับ Response
3. **`services/`** — เก็บ Business Logic ทั้งหมด รวมถึง `docker_runner.py`, `llm_grader.py`, `grading_queue.py` (เขียนแยกจาก HTTP เพื่อให้ทำ unit test ด้วย `pytest` ได้ง่าย)
4. **`repositories/`** — เก็บคำสั่ง query ฐานข้อมูลผ่าน **SQLAlchemy 2.0** (`select(...)`, `Session`)
5. **`models/`** — เก็บ ORM Model ทั้ง 15 ตารางที่เจนอัตโนมัติจากฐานข้อมูลจริงด้วย **`sqlacodegen`**

---

## 2. โครงสร้างโฟลเดอร์ `backend/`

```text
backend/
├── .env                        # ค่า config เฉพาะเครื่อง (ไม่ commit ลง Git)
├── requirements.txt            # รายการ Python packages
├── app/
│   ├── __init__.py
│   ├── main.py                 # จุดเริ่มต้น FastAPI, include_router, /health
│   ├── config.py               # โหลด .env ด้วย pydantic-settings
│   ├── db.py                   # SQLAlchemy Engine, SessionLocal, get_db()
│   ├── security.py             # ตรวจ JWT และ RBAC (require_student / instructor / admin)
│   ├── models/
│   │   ├── __init__.py
│   │   └── tables.py           # ORM Models 15 ตาราง (เจนด้วย sqlacodegen)
│   ├── schemas/                # Pydantic DTO (Request / Response)
│   │   ├── __init__.py
│   │   └── ...
│   ├── repositories/           # SQLAlchemy 2.0 Data Access
│   │   ├── __init__.py
│   │   └── ...
│   ├── services/               # Business Logic, Docker Runner, LLM Grader, Queue
│   │   ├── __init__.py
│   │   └── ...
│   └── routers/                # API Endpoints (/api/v1/...)
│       ├── __init__.py
│       └── ...
└── tests/                      # ชุดทดสอบ pytest
```

---

## 3. ไลบรารีหลักที่เลือกใช้ (Library Stack)

| หมวดหมู่ | ไลบรารีที่ใช้ | หน้าที่ในระบบ | เทียบกับฝั่ง Go (เพื่อความเข้าใจ) |
| :--- | :--- | :--- | :--- |
| **Web Framework** | `fastapi` + `uvicorn[standard]` | สร้าง REST API, Swagger UI (`/docs`) อัตโนมัติ, Dependency Injection (`Depends`) | Gin / Fiber / Echo |
| **ORM** | `SQLAlchemy 2.0` | จัดการ Session, Transaction และ Query ฐานข้อมูล 15 ตารางแบบมี Type Hint (`Mapped[...]`) | GORM |
| **Model Generator** | `sqlacodegen` | อ่านตารางจริงจาก Supabase (`public` schema) แล้วเจนไฟล์ `app/models/tables.py` อัตโนมัติ | `gorm gen` |
| **PostgreSQL Driver** | `psycopg[binary,pool]` (v3) | ไดรเวอร์เชื่อมต่อ PostgreSQL/Supabase (`postgresql+psycopg://...`) | `pgx` / `lib/pq` |
| **Validation & Config** | `pydantic` v2 + `pydantic-settings` | ตรวจรูปแบบ Request/Response DTO และอ่านค่า `.env` อย่างปลอดภัย | Struct + validator + viper |
| **Async HTTP Client** | `httpx` | เรียก OpenAI-compatible LLM Server แบบ Async (`httpx.AsyncClient`) พร้อม timeout & retry | `net/http` |
| **Auth & Security** | `PyJWT` + `bcrypt` | ตรวจสอบ JWT ระหว่าง Next.js ↔ FastAPI และแฮช/ตรวจรหัสผ่าน | `golang-jwt` + `x/crypto/bcrypt` |
| **Testing** | `pytest` + `pytest-asyncio` | เขียน Unit / Integration / Load Test ฝั่ง Backend | `go test` |

---

## 4. การตั้งค่าและคำสั่งใช้งานหลัก

### ตัวแปรสภาพแวดล้อม (`backend/.env`)
```env
DATABASE_URL=postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
INTERNAL_JWT_SECRET=<secret ยาว >= 32 ตัวอักษร ให้ตรงกับฝั่ง Next.js>
LLM_BASE_URL=https://spark-llm.csmsu.net/v1
LLM_MODEL=qwen3.6-35b-a3b
LLM_API_KEY=<API Key ของ LLM Server>
RUNNER_MAX_CONCURRENT=4
RUNNER_DRY_RUN_MAX_CONCURRENT=2
LLM_MAX_CONCURRENT=2
```

### คำสั่งเจน Models จาก Supabase (เมื่อมีการแก้ Schema)
*(ใช้หัว `postgresql+psycopg://` และระบุ `--schemas public` เพื่อเจนเฉพาะ 15 ตารางของ IPASS)*
```powershell
sqlacodegen "postgresql+psycopg://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require" --schemas public --outfile app/models/tables.py
```

### คำสั่งรันเซิร์ฟเวอร์พัฒนา
```powershell
uvicorn app.main:app --reload --port 8000
```
- **Swagger UI (ทดลองยิง API):** `http://127.0.0.1:8000/docs`
- **Health Check:** `http://127.0.0.1:8000/health`

---

## 5. แนวทางและข้อควรระวังสำคัญในการพัฒนา

1. **Driver URL บน Windows (`psycopg` v3):** แปลงหัว `postgresql://` เป็น `postgresql+psycopg://` ใน `db.py` และใช้ Sync `Session` (`def` route หรือ `asyncio.to_thread`) เพื่อไม่ให้ชนกับ `ProactorEventLoop` ที่ `asyncio.create_subprocess_exec` (Docker) ต้องใช้บน Windows
2. **ห้ามใช้คำสั่ง Blocking ใน `async def`:** ในฟังก์ชัน `async def` ให้ใช้ `httpx.AsyncClient`, `asyncio.sleep`, และ `asyncio.create_subprocess_exec` เท่านั้น (ห้ามใช้ `requests` หรือ `subprocess.run`)
3. **จำกัดโหลดด้วย `asyncio.Semaphore` + รัน `--workers 1`:** เมื่อใช้คิวจำกัดโหลด Docker/LLM ในหน่วยความจำ ให้รัน Uvicorn 1 worker เพื่อให้ตัวนับ `RUNNER_MAX_CONCURRENT` และ `LLM_MAX_CONCURRENT` แชร์ร่วมกันจริงทั้งระบบ
4. **ความปลอดภัยของข้อสอบและ RBAC:**
   - ทุก Endpoint ที่ไม่ใช่ `/health` หรือ public auth ต้องผ่าน `Depends(get_current_user)` / `require_student` / `require_instructor` / `require_admin`
   - ฝั่งนิสิตห้ามส่ง `test_cases` ที่ `is_public = FALSE` และห้ามส่ง `problems.reference_solution` ออกไปใน Response โดยเด็ดขาด
   - แยก **SQLAlchemy Model (`models/`)** ออกจาก **Pydantic Schema (`schemas/`)** เสมอ เพื่อควบคุมฟิลด์ที่เปิดเผยอย่างเข้มงวด

---

## 6. ลำดับด่านการย้ายจาก Next.js สู่ FastAPI (Roadmap)

- [ ] **ด่านที่ 1:** โครง Layered Architecture (`config.py`, `db.py`, `sqlacodegen` 15 ตาราง, `GET /api/v1/languages`)
- [ ] **ด่านที่ 2:** `security.py` — ระบบตรวจ JWT + RBAC ด้วย `Depends` (`require_student`, `require_instructor`, `require_admin`)
- [ ] **ด่านที่ 3:** ย้าย Grading Engine (`docker_runner.py`, `llm_grader.py`, `grading_queue.py`, `routers/exam.py`) และเชื่อม Next.js `/api/exam/run` + `/api/exam/status` มาเรียก FastAPI
- [ ] **ด่านที่ 4:** ย้าย Auth & Classroom CRUD (`routers/auth.py`, `courses.py`, `problems.py`, `exams.py`) แทนที่ `ipass_classroom_v1` RPC
- [ ] **ด่านที่ 5:** เพิ่มฟีเจอร์ที่ยังขาด (`SUPER_ADMIN`, `ai_feedback`, `code_quality_score`, `memory_kb`, `room_code`, `leaderboard`, `allow_review`) + เขียน `pytest` และเพิ่มลง CI
