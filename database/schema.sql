-- ============================================================================
-- IPASS Database Schema (PostgreSQL / Supabase)
-- 13 Tables, 18 Relationships
-- ============================================================================

-- 1. ตาราง roles (บทบาทผู้ใช้งาน)
CREATE TABLE roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(30) UNIQUE NOT NULL, -- 'SUPER_ADMIN', 'INSTRUCTOR', 'STUDENT'
    description TEXT
);

-- 2. ตาราง languages (ภาษาโปรแกรมมิ่งที่รองรับ)
CREATE TABLE languages (
    language_id SERIAL PRIMARY KEY,
    language_code VARCHAR(30) UNIQUE NOT NULL, -- 'PYTHON_3_12', 'CPP_17', 'JAVA_17', 'C_11'
    display_name VARCHAR(50) NOT NULL,
    version VARCHAR(30),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 3. ตาราง users (ข้อมูลผู้ใช้งาน)
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    role_id INT NOT NULL REFERENCES roles(role_id) ON DELETE RESTRICT,
    student_no VARCHAR(20) UNIQUE, -- NULL สำหรับอาจารย์และแอดมิน
    email VARCHAR(100) UNIQUE NOT NULL, -- @msu.ac.th
    password_hash VARCHAR(255), -- NULL กรณีล็อกอินผ่าน Google OAuth อย่างเดียว
    google_sub VARCHAR(100) UNIQUE,
    fullname VARCHAR(150) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'SUSPENDED'
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4. ตาราง exams (ข้อมูลรอบการสอบ)
CREATE TABLE exams (
    exam_id SERIAL PRIMARY KEY,
    instructor_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    is_public BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE = เปิดทั่วไป, FALSE = จำกัดเฉพาะ Whitelist
    room_code VARCHAR(50),
    opens_at TIMESTAMP NOT NULL,
    closes_at TIMESTAMP NOT NULL,
    allow_review BOOLEAN NOT NULL DEFAULT FALSE,
    leaderboard_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT', -- 'DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED'
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 5. ตาราง exam_whitelists (รายชื่อนิสิตที่มีสิทธิ์เข้าสอบ)
CREATE TABLE exam_whitelists (
    whitelist_id SERIAL PRIMARY KEY,
    exam_id INT NOT NULL REFERENCES exams(exam_id) ON DELETE CASCADE,
    student_id INT REFERENCES users(user_id) ON DELETE SET NULL, -- Optional (|o) ผูกเมื่อมีบัญชีในระบบ
    student_email VARCHAR(100) NOT NULL,
    added_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (exam_id, student_email)
);

-- 6. ตาราง problems (คลังโจทย์การเขียนโปรแกรม)
CREATE TABLE problems (
    problem_id SERIAL PRIMARY KEY,
    instructor_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    reference_language_id INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    problem_code VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(100),
    statement TEXT NOT NULL,
    input_description TEXT,
    output_description TEXT,
    max_score FLOAT NOT NULL DEFAULT 100.0,
    time_limit_sec FLOAT NOT NULL DEFAULT 1.0,
    memory_limit_mb INT NOT NULL DEFAULT 256,
    library_constraint_mode VARCHAR(30) NOT NULL DEFAULT 'UNRESTRICTED', -- 'UNRESTRICTED', 'NO_LIBRARY', 'STANDARD_ONLY'
    semantic_threshold FLOAT NOT NULL DEFAULT 95.0,
    reference_solution TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 7. ตาราง problem_languages (ภาษาที่อนุญาตให้ใช้ในแต่ละโจทย์)
CREATE TABLE problem_languages (
    problem_lang_id SERIAL PRIMARY KEY,
    problem_id INT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    language_id INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    UNIQUE (problem_id, language_id)
);

-- 8. ตาราง problem_libraries (เงื่อนไขรายการ Library ของโจทย์)
CREATE TABLE problem_libraries (
    problem_lib_id SERIAL PRIMARY KEY,
    problem_id INT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    library_name VARCHAR(100) NOT NULL,
    rule_type VARCHAR(20) NOT NULL DEFAULT 'FORBIDDEN' -- 'ALLOWED', 'FORBIDDEN'
);

-- 9. ตาราง exam_problems (การจัดชุดโจทย์เข้าสู่รอบสอบ)
CREATE TABLE exam_problems (
    exam_problem_id SERIAL PRIMARY KEY,
    exam_id INT NOT NULL REFERENCES exams(exam_id) ON DELETE CASCADE,
    problem_id INT NOT NULL REFERENCES problems(problem_id) ON DELETE RESTRICT,
    assigned_score FLOAT NOT NULL DEFAULT 100.0,
    order_no INT NOT NULL DEFAULT 1,
    UNIQUE (exam_id, problem_id)
);

-- 10. ตาราง test_cases (ชุดข้อมูลทดสอบของแต่ละโจทย์)
CREATE TABLE test_cases (
    test_case_id SERIAL PRIMARY KEY,
    problem_id INT NOT NULL REFERENCES problems(problem_id) ON DELETE CASCADE,
    input_data TEXT NOT NULL,
    expected_output TEXT NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE = Public, FALSE = Hidden
    score_weight FLOAT NOT NULL DEFAULT 1.0,
    order_no INT NOT NULL DEFAULT 1
);

-- 11. ตาราง submissions (ประวัติการส่งคำตอบของนิสิต)
CREATE TABLE submissions (
    submission_id SERIAL PRIMARY KEY,
    exam_problem_id INT NOT NULL REFERENCES exam_problems(exam_problem_id) ON DELETE CASCADE,
    student_id INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    language_id INT NOT NULL REFERENCES languages(language_id) ON DELETE RESTRICT,
    attempt_no INT NOT NULL DEFAULT 1,
    source_code TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'AC', 'WA', 'RE', 'CE'
    passed_cases INT NOT NULL DEFAULT 0,
    total_cases INT NOT NULL DEFAULT 0,
    runtime_ms INT,
    memory_kb INT,
    error_message TEXT,
    submitted_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 12. ตาราง submission_test_results (ผลการตรวจแยกราย Test Case)
CREATE TABLE submission_test_results (
    sub_test_result_id SERIAL PRIMARY KEY,
    submission_id INT NOT NULL REFERENCES submissions(submission_id) ON DELETE CASCADE,
    test_case_id INT NOT NULL REFERENCES test_cases(test_case_id) ON DELETE CASCADE,
    actual_output TEXT,
    is_passed BOOLEAN NOT NULL DEFAULT FALSE,
    runtime_ms INT,
    UNIQUE (submission_id, test_case_id)
);

-- 13. ตาราง evaluation_results (ผลการประเมินเชิงลึกด้วย AI / LLM - ความสัมพันธ์ 1:1)
CREATE TABLE evaluation_results (
    evaluation_id SERIAL PRIMARY KEY,
    submission_id INT UNIQUE NOT NULL REFERENCES submissions(submission_id) ON DELETE CASCADE,
    evaluation_method VARCHAR(30) NOT NULL, -- 'EXACT_MATCH', 'LLM_SEMANTIC', 'FAILED'
    semantic_similarity FLOAT,
    library_compliant BOOLEAN NOT NULL DEFAULT TRUE,
    logic_similarity FLOAT,
    code_quality_score FLOAT,
    final_score FLOAT NOT NULL DEFAULT 0.0,
    ai_feedback TEXT,
    evaluated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Seed Data ข้อมูลตั้งต้น (Roles & Languages)
-- ============================================================================
INSERT INTO roles (role_name, description) VALUES
    ('SUPER_ADMIN', 'ผู้ดูแลระบบสูงสุด จัดการบัญชีผู้ใช้ บทบาท และสถานะเซิร์ฟเวอร์'),
    ('INSTRUCTOR', 'อาจารย์ผู้สอน จัดการคลังโจทย์ รอบสอบ และดูรายงานผลคะแนน'),
    ('STUDENT', 'นิสิตผู้เข้าสอบ ทำข้อสอบ ทดสอบโค้ด และดูผลประเมิน');

INSERT INTO languages (language_code, display_name, version) VALUES
    ('PYTHON_3_12', 'Python', '3.12'),
    ('CPP_17', 'C++', '17'),
    ('JAVA_17', 'Java', '17'),
    ('C_11', 'C', '11');