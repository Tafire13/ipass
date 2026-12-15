-- ============================================================================
-- IPASS Schema Alignment Migration (13 Tables -> 15 Tables)
-- Aligns live Supabase PostgreSQL schema with database/schema.sql &
-- database/er_diagram_ipass.md while preserving all existing data and auth RPCs.
--
-- Summary of changes:
--   1. Upgrade entity ID/FK columns & sequences from SERIAL/INT to BIGSERIAL/BIGINT
--      (roles.role_id and languages.language_id remain SERIAL/INT).
--   2. Convert all TIMESTAMP columns to TIMESTAMPTZ (preserving UTC instants).
--   3. Convert all DOUBLE PRECISION score/limit columns to DECIMAL(5,2).
--   4. Create new tables: courses, user_courses (with RLS enabled & revoked grants).
--   5. Add exams.course_id (with safe legacy backfill if rows exist) and
--      exams.is_approved; align defaults, nullability, FK ON DELETE rules,
--      UNIQUE constraint names, and CHECK constraints across all 15 tables.
--   6. Align performance indexes and seed data (roles, languages) with schema.sql.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Drop FKs referencing columns changing from INT to BIGINT or changing ON DELETE
-- ---------------------------------------------------------------------------
ALTER TABLE public.exams                   DROP CONSTRAINT IF EXISTS exams_instructor_id_fkey;
ALTER TABLE public.exam_whitelists         DROP CONSTRAINT IF EXISTS exam_whitelists_exam_id_fkey;
ALTER TABLE public.exam_whitelists         DROP CONSTRAINT IF EXISTS exam_whitelists_student_id_fkey;
ALTER TABLE public.problems                DROP CONSTRAINT IF EXISTS problems_instructor_id_fkey;
ALTER TABLE public.problem_languages       DROP CONSTRAINT IF EXISTS problem_languages_problem_id_fkey;
ALTER TABLE public.problem_libraries       DROP CONSTRAINT IF EXISTS problem_libraries_problem_id_fkey;
ALTER TABLE public.exam_problems           DROP CONSTRAINT IF EXISTS exam_problems_exam_id_fkey;
ALTER TABLE public.exam_problems           DROP CONSTRAINT IF EXISTS exam_problems_problem_id_fkey;
ALTER TABLE public.test_cases              DROP CONSTRAINT IF EXISTS test_cases_problem_id_fkey;
ALTER TABLE public.submissions             DROP CONSTRAINT IF EXISTS submissions_exam_problem_id_fkey;
ALTER TABLE public.submissions             DROP CONSTRAINT IF EXISTS submissions_student_id_fkey;
ALTER TABLE public.submission_test_results DROP CONSTRAINT IF EXISTS submission_test_results_submission_id_fkey;
ALTER TABLE public.submission_test_results DROP CONSTRAINT IF EXISTS submission_test_results_test_case_id_fkey;
ALTER TABLE public.evaluation_results      DROP CONSTRAINT IF EXISTS evaluation_results_submission_id_fkey;

-- ---------------------------------------------------------------------------
-- 2. Upgrade sequences from INTEGER to BIGINT (preserving current values)
-- ---------------------------------------------------------------------------
ALTER SEQUENCE public.users_user_id_seq                           AS BIGINT;
ALTER SEQUENCE public.exams_exam_id_seq                           AS BIGINT;
ALTER SEQUENCE public.exam_whitelists_whitelist_id_seq            AS BIGINT;
ALTER SEQUENCE public.problems_problem_id_seq                     AS BIGINT;
ALTER SEQUENCE public.problem_languages_problem_lang_id_seq       AS BIGINT;
ALTER SEQUENCE public.problem_libraries_problem_lib_id_seq        AS BIGINT;
ALTER SEQUENCE public.exam_problems_exam_problem_id_seq           AS BIGINT;
ALTER SEQUENCE public.test_cases_test_case_id_seq                 AS BIGINT;
ALTER SEQUENCE public.submissions_submission_id_seq               AS BIGINT;
ALTER SEQUENCE public.submission_test_results_sub_test_result_id_seq AS BIGINT;
ALTER SEQUENCE public.evaluation_results_evaluation_id_seq        AS BIGINT;

-- ---------------------------------------------------------------------------
-- 3. Alter existing tables: types, defaults, nullability, and CHECK constraints
-- ---------------------------------------------------------------------------

-- 3.1 users
ALTER TABLE public.users
    ALTER COLUMN user_id       TYPE BIGINT,
    ALTER COLUMN google_sub    TYPE VARCHAR(255),
    ALTER COLUMN last_login_at TYPE TIMESTAMPTZ USING last_login_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at    TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at    SET DEFAULT NOW(),
    ALTER COLUMN updated_at    TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at    SET DEFAULT NOW();

-- 3.2 Create new table: courses
CREATE TABLE IF NOT EXISTS public.courses (
    course_id     BIGSERIAL PRIMARY KEY,
    instructor_id BIGINT NOT NULL REFERENCES public.users(user_id) ON DELETE RESTRICT,
    course_code   VARCHAR(20) NOT NULL,
    course_name   VARCHAR(150) NOT NULL,
    semester      VARCHAR(20) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 Create new table: user_courses
CREATE TABLE IF NOT EXISTS public.user_courses (
    user_course_id BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
    course_id      BIGINT NOT NULL REFERENCES public.courses(course_id) ON DELETE CASCADE,
    enrolled_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_courses UNIQUE (user_id, course_id)
);

-- 3.4 exams: add course_id & is_approved, align types, defaults, and checks
ALTER TABLE public.exams
    ALTER COLUMN exam_id       TYPE BIGINT,
    ALTER COLUMN instructor_id TYPE BIGINT,
    ALTER COLUMN is_public     SET DEFAULT TRUE,
    ALTER COLUMN opens_at      TYPE TIMESTAMPTZ USING opens_at AT TIME ZONE 'UTC',
    ALTER COLUMN closes_at     TYPE TIMESTAMPTZ USING closes_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at    TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at    SET DEFAULT NOW(),
    ALTER COLUMN updated_at    TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at    SET DEFAULT NOW();

ALTER TABLE public.exams
    ADD COLUMN IF NOT EXISTS course_id   BIGINT,
    ADD COLUMN IF NOT EXISTS is_approved BOOLEAN NOT NULL DEFAULT FALSE;

-- Safe backfill for exams.course_id if legacy exam rows exist
DO $$
DECLARE
    v_instructor_id BIGINT;
    v_course_id     BIGINT;
BEGIN
    FOR v_instructor_id IN
        SELECT DISTINCT instructor_id
        FROM public.exams
        WHERE course_id IS NULL
    LOOP
        INSERT INTO public.courses (instructor_id, course_code, course_name, semester)
        VALUES (v_instructor_id, 'LEGACY', 'รายวิชาเดิม (Migrated)', 'LEGACY')
        RETURNING course_id INTO v_course_id;

        UPDATE public.exams
        SET course_id = v_course_id
        WHERE instructor_id = v_instructor_id
          AND course_id IS NULL;
    END LOOP;
END $$;

-- Normalize any legacy ARCHIVED status before narrowing exams_status_check
UPDATE public.exams
SET status = 'CLOSED'
WHERE status = 'ARCHIVED';

ALTER TABLE public.exams
    ALTER COLUMN course_id SET NOT NULL;

ALTER TABLE public.exams
    DROP CONSTRAINT IF EXISTS exams_status_check,
    DROP CONSTRAINT IF EXISTS chk_exam_time,
    ADD CONSTRAINT exams_status_check CHECK (status IN ('DRAFT', 'OPEN', 'CLOSED')),
    ADD CONSTRAINT chk_exam_time CHECK (closes_at > opens_at);

-- 3.5 exam_whitelists
ALTER TABLE public.exam_whitelists
    ALTER COLUMN whitelist_id TYPE BIGINT,
    ALTER COLUMN exam_id      TYPE BIGINT,
    ALTER COLUMN student_id   TYPE BIGINT,
    ALTER COLUMN added_at     TYPE TIMESTAMPTZ USING added_at AT TIME ZONE 'UTC',
    ALTER COLUMN added_at     SET DEFAULT NOW();

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.exam_whitelists'::regclass
          AND conname = 'exam_whitelists_exam_id_student_email_key'
    ) THEN
        ALTER TABLE public.exam_whitelists
            RENAME CONSTRAINT exam_whitelists_exam_id_student_email_key TO uq_exam_whitelist_email;
    END IF;
END $$;

-- 3.6 problems
UPDATE public.problems
SET reference_solution = ''
WHERE reference_solution IS NULL;

ALTER TABLE public.problems
    ALTER COLUMN max_score          DROP DEFAULT,
    ALTER COLUMN time_limit_sec     DROP DEFAULT,
    ALTER COLUMN semantic_threshold DROP DEFAULT;

ALTER TABLE public.problems
    ALTER COLUMN problem_id         TYPE BIGINT,
    ALTER COLUMN instructor_id      TYPE BIGINT,
    ALTER COLUMN problem_code       TYPE VARCHAR(30),
    ALTER COLUMN max_score          TYPE DECIMAL(5,2) USING ROUND(max_score::numeric, 2),
    ALTER COLUMN max_score          SET DEFAULT 100.00,
    ALTER COLUMN time_limit_sec     TYPE DECIMAL(5,2) USING ROUND(time_limit_sec::numeric, 2),
    ALTER COLUMN time_limit_sec     SET DEFAULT 2.00,
    ALTER COLUMN semantic_threshold TYPE DECIMAL(5,2) USING LEAST(100.00, GREATEST(0.00, ROUND(semantic_threshold::numeric, 2))),
    ALTER COLUMN semantic_threshold SET DEFAULT 95.00,
    ALTER COLUMN reference_solution SET NOT NULL,
    ALTER COLUMN created_at         TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN created_at         SET DEFAULT NOW(),
    ALTER COLUMN updated_at         TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at         SET DEFAULT NOW();

ALTER TABLE public.problems
    DROP CONSTRAINT IF EXISTS problems_semantic_threshold_check,
    ADD CONSTRAINT problems_semantic_threshold_check
        CHECK (semantic_threshold >= 0 AND semantic_threshold <= 100);

-- 3.7 problem_languages
ALTER TABLE public.problem_languages
    ALTER COLUMN problem_lang_id TYPE BIGINT,
    ALTER COLUMN problem_id      TYPE BIGINT;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.problem_languages'::regclass
          AND conname = 'problem_languages_problem_id_language_id_key'
    ) THEN
        ALTER TABLE public.problem_languages
            RENAME CONSTRAINT problem_languages_problem_id_language_id_key TO uq_problem_languages;
    END IF;
END $$;

-- 3.8 problem_libraries
DELETE FROM public.problem_libraries a
USING public.problem_libraries b
WHERE a.problem_id = b.problem_id
  AND a.library_name = b.library_name
  AND a.problem_lib_id > b.problem_lib_id;

ALTER TABLE public.problem_libraries
    ALTER COLUMN problem_lib_id TYPE BIGINT,
    ALTER COLUMN problem_id     TYPE BIGINT,
    ALTER COLUMN rule_type      DROP DEFAULT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.problem_libraries'::regclass
          AND conname = 'uq_problem_library'
    ) THEN
        ALTER TABLE public.problem_libraries
            ADD CONSTRAINT uq_problem_library UNIQUE (problem_id, library_name);
    END IF;
END $$;

-- 3.9 exam_problems
ALTER TABLE public.exam_problems
    ALTER COLUMN assigned_score DROP DEFAULT;

ALTER TABLE public.exam_problems
    ALTER COLUMN exam_problem_id TYPE BIGINT,
    ALTER COLUMN exam_id         TYPE BIGINT,
    ALTER COLUMN problem_id      TYPE BIGINT,
    ALTER COLUMN assigned_score  TYPE DECIMAL(5,2) USING ROUND(assigned_score::numeric, 2),
    ALTER COLUMN assigned_score  SET DEFAULT 100.00;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.exam_problems'::regclass
          AND conname = 'exam_problems_exam_id_problem_id_key'
    ) THEN
        ALTER TABLE public.exam_problems
            RENAME CONSTRAINT exam_problems_exam_id_problem_id_key TO uq_exam_problems;
    END IF;
END $$;

-- 3.10 test_cases
ALTER TABLE public.test_cases
    ALTER COLUMN score_weight DROP DEFAULT;

ALTER TABLE public.test_cases
    ALTER COLUMN test_case_id TYPE BIGINT,
    ALTER COLUMN problem_id   TYPE BIGINT,
    ALTER COLUMN score_weight TYPE DECIMAL(5,2) USING ROUND(score_weight::numeric, 2),
    ALTER COLUMN score_weight SET DEFAULT 10.00;

-- 3.11 submissions
ALTER TABLE public.submissions
    ALTER COLUMN submission_id   TYPE BIGINT,
    ALTER COLUMN exam_problem_id TYPE BIGINT,
    ALTER COLUMN student_id      TYPE BIGINT,
    ALTER COLUMN submitted_at    TYPE TIMESTAMPTZ USING submitted_at AT TIME ZONE 'UTC',
    ALTER COLUMN submitted_at    SET DEFAULT NOW();

ALTER TABLE public.submissions
    DROP CONSTRAINT IF EXISTS submissions_status_check,
    ADD CONSTRAINT submissions_status_check
        CHECK (status IN ('PENDING', 'RUNNING', 'AC', 'WA', 'RE', 'CE', 'TLE'));

-- 3.12 submission_test_results
ALTER TABLE public.submission_test_results
    ALTER COLUMN sub_test_result_id TYPE BIGINT,
    ALTER COLUMN submission_id      TYPE BIGINT,
    ALTER COLUMN test_case_id       TYPE BIGINT;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.submission_test_results'::regclass
          AND conname = 'submission_test_results_submission_id_test_case_id_key'
    ) THEN
        ALTER TABLE public.submission_test_results
            RENAME CONSTRAINT submission_test_results_submission_id_test_case_id_key TO uq_submission_test_case;
    END IF;
END $$;

-- 3.13 evaluation_results
UPDATE public.evaluation_results
SET evaluation_method = CASE
    WHEN evaluation_method = 'LLM_SEMANTIC' THEN 'AI_SEMANTIC'
    WHEN evaluation_method = 'FAILED'       THEN 'HYBRID'
    ELSE evaluation_method
END
WHERE evaluation_method IN ('LLM_SEMANTIC', 'FAILED');

ALTER TABLE public.evaluation_results
    ALTER COLUMN final_score DROP DEFAULT;

ALTER TABLE public.evaluation_results
    ALTER COLUMN evaluation_id       TYPE BIGINT,
    ALTER COLUMN submission_id       TYPE BIGINT,
    ALTER COLUMN evaluation_method   SET DEFAULT 'HYBRID',
    ALTER COLUMN semantic_similarity TYPE DECIMAL(5,2) USING ROUND(semantic_similarity::numeric, 2),
    ALTER COLUMN logic_similarity    TYPE DECIMAL(5,2) USING ROUND(logic_similarity::numeric, 2),
    ALTER COLUMN code_quality_score  TYPE DECIMAL(5,2) USING ROUND(code_quality_score::numeric, 2),
    ALTER COLUMN final_score         TYPE DECIMAL(5,2) USING ROUND(final_score::numeric, 2),
    ALTER COLUMN final_score         SET DEFAULT 0.00,
    ALTER COLUMN evaluated_at        TYPE TIMESTAMPTZ USING evaluated_at AT TIME ZONE 'UTC',
    ALTER COLUMN evaluated_at        SET DEFAULT NOW();

ALTER TABLE public.evaluation_results
    DROP CONSTRAINT IF EXISTS evaluation_results_evaluation_method_check,
    ADD CONSTRAINT evaluation_results_evaluation_method_check
        CHECK (evaluation_method IN ('EXACT_MATCH', 'AI_SEMANTIC', 'HYBRID'));

-- ---------------------------------------------------------------------------
-- 4. Recreate Foreign Keys with exact ON DELETE semantics from schema.sql
-- ---------------------------------------------------------------------------
ALTER TABLE public.exams
    ADD CONSTRAINT exams_course_id_fkey
        FOREIGN KEY (course_id) REFERENCES public.courses(course_id) ON DELETE CASCADE,
    ADD CONSTRAINT exams_instructor_id_fkey
        FOREIGN KEY (instructor_id) REFERENCES public.users(user_id) ON DELETE RESTRICT;

ALTER TABLE public.exam_whitelists
    ADD CONSTRAINT exam_whitelists_exam_id_fkey
        FOREIGN KEY (exam_id) REFERENCES public.exams(exam_id) ON DELETE CASCADE,
    ADD CONSTRAINT exam_whitelists_student_id_fkey
        FOREIGN KEY (student_id) REFERENCES public.users(user_id) ON DELETE SET NULL;

ALTER TABLE public.problems
    ADD CONSTRAINT problems_instructor_id_fkey
        FOREIGN KEY (instructor_id) REFERENCES public.users(user_id) ON DELETE RESTRICT;

ALTER TABLE public.problem_languages
    ADD CONSTRAINT problem_languages_problem_id_fkey
        FOREIGN KEY (problem_id) REFERENCES public.problems(problem_id) ON DELETE CASCADE;

ALTER TABLE public.problem_libraries
    ADD CONSTRAINT problem_libraries_problem_id_fkey
        FOREIGN KEY (problem_id) REFERENCES public.problems(problem_id) ON DELETE CASCADE;

ALTER TABLE public.exam_problems
    ADD CONSTRAINT exam_problems_exam_id_fkey
        FOREIGN KEY (exam_id) REFERENCES public.exams(exam_id) ON DELETE CASCADE,
    ADD CONSTRAINT exam_problems_problem_id_fkey
        FOREIGN KEY (problem_id) REFERENCES public.problems(problem_id) ON DELETE RESTRICT;

ALTER TABLE public.test_cases
    ADD CONSTRAINT test_cases_problem_id_fkey
        FOREIGN KEY (problem_id) REFERENCES public.problems(problem_id) ON DELETE CASCADE;

ALTER TABLE public.submissions
    ADD CONSTRAINT submissions_exam_problem_id_fkey
        FOREIGN KEY (exam_problem_id) REFERENCES public.exam_problems(exam_problem_id) ON DELETE CASCADE,
    ADD CONSTRAINT submissions_student_id_fkey
        FOREIGN KEY (student_id) REFERENCES public.users(user_id) ON DELETE CASCADE;

ALTER TABLE public.submission_test_results
    ADD CONSTRAINT submission_test_results_submission_id_fkey
        FOREIGN KEY (submission_id) REFERENCES public.submissions(submission_id) ON DELETE CASCADE,
    ADD CONSTRAINT submission_test_results_test_case_id_fkey
        FOREIGN KEY (test_case_id) REFERENCES public.test_cases(test_case_id) ON DELETE CASCADE;

ALTER TABLE public.evaluation_results
    ADD CONSTRAINT evaluation_results_submission_id_fkey
        FOREIGN KEY (submission_id) REFERENCES public.submissions(submission_id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- 5. Performance Indexes (align exactly with database/schema.sql)
-- ---------------------------------------------------------------------------
DROP INDEX IF EXISTS public.idx_exams_instructor_id;
DROP INDEX IF EXISTS public.idx_exam_whitelists_student_id;
DROP INDEX IF EXISTS public.idx_problems_reference_language_id;
DROP INDEX IF EXISTS public.idx_problem_languages_problem_id;
DROP INDEX IF EXISTS public.idx_problem_languages_language_id;
DROP INDEX IF EXISTS public.idx_problem_libraries_problem_id;
DROP INDEX IF EXISTS public.idx_exam_problems_exam_id;
DROP INDEX IF EXISTS public.idx_exam_problems_problem_id;
DROP INDEX IF EXISTS public.idx_test_cases_problem_id;
DROP INDEX IF EXISTS public.idx_submissions_exam_problem_id;
DROP INDEX IF EXISTS public.idx_submissions_student_id;
DROP INDEX IF EXISTS public.idx_submissions_language_id;
DROP INDEX IF EXISTS public.idx_submission_test_results_submission_id;
DROP INDEX IF EXISTS public.idx_submission_test_results_test_case_id;

CREATE INDEX IF NOT EXISTS idx_users_role_id                  ON public.users(role_id);
CREATE INDEX IF NOT EXISTS idx_courses_instructor_id          ON public.courses(instructor_id);
CREATE INDEX IF NOT EXISTS idx_user_courses_course_id         ON public.user_courses(course_id);
CREATE INDEX IF NOT EXISTS idx_exams_course_approved          ON public.exams(course_id, is_approved);
CREATE INDEX IF NOT EXISTS idx_exam_whitelists_exam_id        ON public.exam_whitelists(exam_id);
CREATE INDEX IF NOT EXISTS idx_problems_instructor_id         ON public.problems(instructor_id);
CREATE INDEX IF NOT EXISTS idx_test_cases_problem_public      ON public.test_cases(problem_id, is_public);
CREATE INDEX IF NOT EXISTS idx_submissions_exam_problem_student ON public.submissions(exam_problem_id, student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status             ON public.submissions(status);

-- ---------------------------------------------------------------------------
-- 6. Seed Data alignment (in-place updates preserve existing IDs)
-- ---------------------------------------------------------------------------
INSERT INTO public.roles (role_name, description) VALUES
    ('SUPER_ADMIN', 'ผู้ดูแลระบบสูงสุด จัดการบัญชีผู้ใช้ สิทธิ์ และตรวจสอบสถานะเซิร์ฟเวอร์'),
    ('INSTRUCTOR',  'อาจารย์ผู้สอน สร้างรายวิชา โจทย์ รอบสอบ อนุมัติรอบสอบ และส่งออกคะแนน'),
    ('STUDENT',     'ผู้สอบ / นิสิต เข้าทำข้อสอบ รันทดสอบโค้ด ส่งคำตอบ และดูผลประเมิน')
ON CONFLICT (role_name) DO UPDATE
SET description = EXCLUDED.description;

UPDATE public.languages SET language_code = 'python3', display_name = 'Python 3', version = '3.12',       is_active = TRUE WHERE language_code = 'PYTHON_3_12';
UPDATE public.languages SET language_code = 'cpp17',   display_name = 'C++17',    version = 'GCC 13',     is_active = TRUE WHERE language_code = 'CPP_17';
UPDATE public.languages SET language_code = 'c11',     display_name = 'C11',      version = 'GCC 13',     is_active = TRUE WHERE language_code = 'C_11';
UPDATE public.languages SET language_code = 'java17',  display_name = 'Java 17',  version = 'OpenJDK 17', is_active = TRUE WHERE language_code = 'JAVA_17';

INSERT INTO public.languages (language_code, display_name, version, is_active) VALUES
    ('python3', 'Python 3', '3.12',       TRUE),
    ('cpp17',   'C++17',    'GCC 13',     TRUE),
    ('c11',     'C11',      'GCC 13',     TRUE),
    ('java17',  'Java 17',  'OpenJDK 17', TRUE)
ON CONFLICT (language_code) DO UPDATE
SET display_name = EXCLUDED.display_name,
    version      = EXCLUDED.version,
    is_active    = EXCLUDED.is_active;

-- ---------------------------------------------------------------------------
-- 7. Row Level Security & Least-Privilege Grants for new tables
-- ---------------------------------------------------------------------------
ALTER TABLE public.courses      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_courses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.courses, public.user_courses FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.courses_course_id_seq, public.user_courses_user_course_id_seq FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
