-- ============================================================================
-- IPASS (Intelligent Programming Assessment & Sandbox System)
-- Database Schema for PostgreSQL / Supabase (15 Tables)
-- ============================================================================

-- 1. roles: บทบาทผู้ใช้งานมาตรฐาน (RBAC)
CREATE TABLE roles (
    role_id     SERIAL PRIMARY KEY,
    role_name   VARCHAR(30) NOT NULL UNIQUE,
    description TEXT
);

-- 2. languages: ภาษาโปรแกรมที่ระบบรองรับ
CREATE TABLE languages (
    language_id   SERIAL PRIMARY KEY,
    language_code VARCHAR(30) NOT NULL UNIQUE,
    display_name  VARCHAR(50) NOT NULL,
    version       VARCHAR(30),
    is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. users: ข้อมูลบัญชีผู้ใช้งานและสิทธิ์
CREATE TABLE users (
    user_id       BIGSERIAL PRIMARY KEY,
    role_id       INT NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
    student_no    VARCHAR(20) UNIQUE,
    email         VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255),
    google_sub    VARCHAR(255) UNIQUE,
    fullname      VARCHAR(150) NOT NULL,
    status        VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                  CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    last_login_at TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. courses: รายวิชาที่อาจารย์สร้าง
CREATE TABLE courses (
    course_id     BIGSERIAL PRIMARY KEY,
    instructor_id BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    course_code   VARCHAR(20) NOT NULL,
    course_name   VARCHAR(150) NOT NULL,
    semester      VARCHAR(20) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. user_courses: รายชื่อสมาชิก/นิสิตในแต่ละรายวิชา (M:N)
CREATE TABLE user_courses (
    user_course_id BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    course_id      BIGINT NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    enrolled_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_courses UNIQUE (user_id, course_id)
);

-- 6. exams: ข้อมูลรอบสอบและสถานะการอนุมัติเผยแพร่
CREATE TABLE exams (
    exam_id             BIGSERIAL PRIMARY KEY,
    course_id           BIGINT NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
    instructor_id       BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    title               VARCHAR(200) NOT NULL,
    description         TEXT,
    is_public           BOOLEAN NOT NULL DEFAULT TRUE,
    is_approved         BOOLEAN NOT NULL DEFAULT FALSE,
    room_code           VARCHAR(50),
    opens_at            TIMESTAMPTZ NOT NULL,
    closes_at           TIMESTAMPTZ NOT NULL,
    allow_review        BOOLEAN NOT NULL DEFAULT FALSE,
    leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    status              VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
                        CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_exam_time CHECK (closes_at > opens_at)
);

-- 7. exam_whitelists: รายชื่อสิทธิ์เข้าสอบเฉพาะบุคคล (กรณี is_public = FALSE)
CREATE TABLE exam_whitelists (
    whitelist_id  BIGSERIAL PRIMARY KEY,
    exam_id       BIGINT NOT NULL REFERENCES exams(exam_id) ON DELETE CASCADE,
    student_id    BIGINT REFERENCES users(user_id) ON DELETE SET NULL,
    student_email VARCHAR(100) NOT NULL,
    added_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_exam_whitelist_email UNIQUE (exam_id, student_email)
);

-- 8. problems: คลังโจทย์ปัญหาและโค้ดเฉลยต้นแบบ
CREATE TABLE problems (
    problem_id              BIGSERIAL PRIMARY KEY,
    instructor_id           BIGINT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    reference_language_id   INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    problem_code            VARCHAR(30) NOT NULL UNIQUE,
    title                   VARCHAR(200) NOT NULL,
    category                VARCHAR(100),
    statement               TEXT NOT NULL,
    input_description       TEXT,
    output_description      TEXT,
    max_score               DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    time_limit_sec          DECIMAL(5,2) NOT NULL DEFAULT 2.00,
    memory_limit_mb         INT NOT NULL DEFAULT 256,
    library_constraint_mode VARCHAR(30) NOT NULL DEFAULT 'UNRESTRICTED'
                            CHECK (library_constraint_mode IN ('UNRESTRICTED', 'NO_LIBRARY', 'STANDARD_ONLY')),
    semantic_threshold      DECIMAL(5,2) NOT NULL DEFAULT 95.00
                            CHECK (semantic_threshold >= 0 AND semantic_threshold <= 100),
    reference_solution      TEXT NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. problem_languages: ภาษาโปรแกรมที่อนุญาตในแต่ละโจทย์ (M:N)
CREATE TABLE problem_languages (
    problem_lang_id BIGSERIAL PRIMARY KEY,
    problem_id      BIGINT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    language_id     INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    CONSTRAINT uq_problem_languages UNIQUE (problem_id, language_id)
);

-- 10. problem_libraries: กฎการอนุญาตหรือห้ามใช้ Library ของโจทย์
CREATE TABLE problem_libraries (
    problem_lib_id BIGSERIAL PRIMARY KEY,
    problem_id     BIGINT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    library_name   VARCHAR(100) NOT NULL,
    rule_type      VARCHAR(20) NOT NULL CHECK (rule_type IN ('ALLOWED', 'FORBIDDEN')),
    CONSTRAINT uq_problem_library UNIQUE (problem_id, library_name)
);

-- 11. exam_problems: การจัดชุดโจทย์ลงในรอบสอบ (M:N)
CREATE TABLE exam_problems (
    exam_problem_id BIGSERIAL PRIMARY KEY,
    exam_id         BIGINT NOT NULL REFERENCES exams(exam_id) ON DELETE CASCADE,
    problem_id      BIGINT NOT NULL REFERENCES problems(problem_id) ON DELETE RESTRICT,
    assigned_score  DECIMAL(5,2) NOT NULL DEFAULT 100.00,
    order_no        INT NOT NULL DEFAULT 1,
    CONSTRAINT uq_exam_problems UNIQUE (exam_id, problem_id)
);

-- 12. test_cases: ชุดข้อมูลทดสอบ Public และ Hidden
CREATE TABLE test_cases (
    test_case_id    BIGSERIAL PRIMARY KEY,
    problem_id      BIGINT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    input_data      TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    is_public       BOOLEAN NOT NULL DEFAULT FALSE,
    score_weight    DECIMAL(5,2) NOT NULL DEFAULT 10.00,
    order_no        INT NOT NULL DEFAULT 1
);

-- 13. submissions: ประวัติการส่งคำตอบของผู้สอบ
CREATE TABLE submissions (
    submission_id   BIGSERIAL PRIMARY KEY,
    exam_problem_id BIGINT NOT NULL REFERENCES exam_problems(exam_problem_id) ON DELETE CASCADE,
    student_id      BIGINT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    language_id     INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    attempt_no      INT NOT NULL DEFAULT 1,
    source_code     TEXT NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (status IN ('PENDING', 'RUNNING', 'AC', 'WA', 'RE', 'CE', 'TLE')),
    passed_cases    INT NOT NULL DEFAULT 0,
    total_cases     INT NOT NULL DEFAULT 0,
    runtime_ms      INT,
    memory_kb       INT,
    error_message   TEXT,
    submitted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. submission_test_results: ผลตรวจราย Test Case ต่อการส่ง (M:N)
CREATE TABLE submission_test_results (
    sub_test_result_id BIGSERIAL PRIMARY KEY,
    submission_id      BIGINT NOT NULL REFERENCES submissions(submission_id) ON DELETE CASCADE,
    test_case_id       BIGINT NOT NULL REFERENCES test_cases(test_case_id) ON DELETE CASCADE,
    actual_output      TEXT,
    is_passed          BOOLEAN NOT NULL DEFAULT FALSE,
    runtime_ms         INT,
    CONSTRAINT uq_submission_test_case UNIQUE (submission_id, test_case_id)
);

-- 15. evaluation_results: ผลการวิเคราะห์เชิงลึกจาก AI (1:0..1)
CREATE TABLE evaluation_results (
    evaluation_id       BIGSERIAL PRIMARY KEY,
    submission_id       BIGINT NOT NULL UNIQUE REFERENCES submissions(submission_id) ON DELETE CASCADE,
    evaluation_method   VARCHAR(30) NOT NULL DEFAULT 'HYBRID'
                        CHECK (evaluation_method IN ('EXACT_MATCH', 'AI_SEMANTIC', 'HYBRID')),
    semantic_similarity DECIMAL(5,2),
    library_compliant   BOOLEAN NOT NULL DEFAULT TRUE,
    logic_similarity    DECIMAL(5,2),
    code_quality_score  DECIMAL(5,2),
    final_score         DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    ai_feedback         TEXT,
    evaluated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes สำหรับเพิ่มประสิทธิภาพการสืบค้น (Performance Indexes)
-- ============================================================================
CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_courses_instructor_id ON courses(instructor_id);
CREATE INDEX idx_user_courses_course_id ON user_courses(course_id);
CREATE INDEX idx_exams_course_approved ON exams(course_id, is_approved);
CREATE INDEX idx_exam_whitelists_exam_id ON exam_whitelists(exam_id);
CREATE INDEX idx_problems_instructor_id ON problems(instructor_id);
CREATE INDEX idx_test_cases_problem_public ON test_cases(problem_id, is_public);
CREATE INDEX idx_submissions_exam_problem_student ON submissions(exam_problem_id, student_id);
CREATE INDEX idx_submissions_status ON submissions(status);

-- ============================================================================
-- Seed Data เริ่มต้น (บทบาทผู้ใช้ และภาษาโปรแกรมพื้นฐาน)
-- ============================================================================
INSERT INTO roles (role_name, description) VALUES
    ('SUPER_ADMIN', 'ผู้ดูแลระบบสูงสุด จัดการบัญชีผู้ใช้ สิทธิ์ และตรวจสอบสถานะเซิร์ฟเวอร์'),
    ('INSTRUCTOR',  'อาจารย์ผู้สอน สร้างรายวิชา โจทย์ รอบสอบ อนุมัติรอบสอบ และส่งออกคะแนน'),
    ('STUDENT',     'ผู้สอบ / นิสิต เข้าทำข้อสอบ รันทดสอบโค้ด ส่งคำตอบ และดูผลประเมิน');

INSERT INTO languages (language_code, display_name, version, is_active) VALUES
    ('python3', 'Python 3', '3.12', TRUE),
    ('cpp17',   'C++17',    'GCC 13', TRUE),
    ('c11',     'C11',      'GCC 13', TRUE),
    ('java17',  'Java 17',  'OpenJDK 17', TRUE);