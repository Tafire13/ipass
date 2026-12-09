-- ============================================================================
-- IPASS Initial Schema + Credential Authentication
-- Mirrors database/schema.sql (13 tables, 18 relationships)
--
-- Security model
--   * Row Level Security is enabled on every table with no policies, so the
--     publishable (anon) key used by the Next.js server cannot read or write
--     tables directly.
--   * Authentication runs through SECURITY DEFINER functions that are the only
--     callable surface. Passwords are hashed with bcrypt inside PostgreSQL
--     (pgcrypto). Hashes never leave the database.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- 1. roles
create table if not exists public.roles (
    role_id serial primary key,
    role_name varchar(30) not null unique,
    description text
);

-- 2. languages
create table if not exists public.languages (
    language_id serial primary key,
    language_code varchar(30) not null unique,
    display_name varchar(50) not null,
    version varchar(30),
    is_active boolean not null default true
);

-- 3. users
create table if not exists public.users (
    user_id serial primary key,
    role_id integer not null references public.roles(role_id) on delete restrict,
    student_no varchar(20) unique,
    email varchar(100) not null unique,
    password_hash varchar(255),
    google_sub varchar(100) unique,
    fullname varchar(150) not null,
    status varchar(20) not null default 'ACTIVE'
        check (status in ('ACTIVE', 'SUSPENDED')),
    last_login_at timestamp,
    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);

-- 4. exams
create table if not exists public.exams (
    exam_id serial primary key,
    instructor_id integer not null references public.users(user_id) on delete cascade,
    title varchar(200) not null,
    description text,
    is_public boolean not null default false,
    room_code varchar(50),
    opens_at timestamp not null,
    closes_at timestamp not null,
    allow_review boolean not null default false,
    leaderboard_enabled boolean not null default true,
    status varchar(20) not null default 'DRAFT'
        check (status in ('DRAFT', 'OPEN', 'CLOSED', 'ARCHIVED')),
    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);

-- 5. exam_whitelists
create table if not exists public.exam_whitelists (
    whitelist_id serial primary key,
    exam_id integer not null references public.exams(exam_id) on delete cascade,
    student_id integer references public.users(user_id) on delete set null,
    student_email varchar(100) not null,
    added_at timestamp not null default now(),
    unique (exam_id, student_email)
);

-- 6. problems
create table if not exists public.problems (
    problem_id serial primary key,
    instructor_id integer not null references public.users(user_id) on delete cascade,
    reference_language_id integer not null references public.languages(language_id) on delete restrict,
    problem_code varchar(50) not null unique,
    title varchar(200) not null,
    category varchar(100),
    statement text not null,
    input_description text,
    output_description text,
    max_score float not null default 100.0,
    time_limit_sec float not null default 1.0,
    memory_limit_mb integer not null default 256,
    library_constraint_mode varchar(30) not null default 'UNRESTRICTED'
        check (library_constraint_mode in ('UNRESTRICTED', 'NO_LIBRARY', 'STANDARD_ONLY')),
    semantic_threshold float not null default 95.0,
    reference_solution text,
    created_at timestamp not null default now(),
    updated_at timestamp not null default now()
);

-- 7. problem_languages
create table if not exists public.problem_languages (
    problem_lang_id serial primary key,
    problem_id integer not null references public.problems(problem_id) on delete cascade,
    language_id integer not null references public.languages(language_id) on delete restrict,
    unique (problem_id, language_id)
);

-- 8. problem_libraries
create table if not exists public.problem_libraries (
    problem_lib_id serial primary key,
    problem_id integer not null references public.problems(problem_id) on delete cascade,
    library_name varchar(100) not null,
    rule_type varchar(20) not null default 'FORBIDDEN'
        check (rule_type in ('ALLOWED', 'FORBIDDEN'))
);

-- 9. exam_problems
create table if not exists public.exam_problems (
    exam_problem_id serial primary key,
    exam_id integer not null references public.exams(exam_id) on delete cascade,
    problem_id integer not null references public.problems(problem_id) on delete restrict,
    assigned_score float not null default 100.0,
    order_no integer not null default 1,
    unique (exam_id, problem_id)
);

-- 10. test_cases
create table if not exists public.test_cases (
    test_case_id serial primary key,
    problem_id integer not null references public.problems(problem_id) on delete cascade,
    input_data text not null,
    expected_output text not null,
    is_public boolean not null default false,
    score_weight float not null default 1.0,
    order_no integer not null default 1
);

-- 11. submissions
create table if not exists public.submissions (
    submission_id serial primary key,
    exam_problem_id integer not null references public.exam_problems(exam_problem_id) on delete cascade,
    student_id integer not null references public.users(user_id) on delete cascade,
    language_id integer not null references public.languages(language_id) on delete restrict,
    attempt_no integer not null default 1,
    source_code text not null,
    status varchar(20) not null default 'PENDING'
        check (status in ('PENDING', 'AC', 'WA', 'RE', 'CE', 'TLE')),
    passed_cases integer not null default 0,
    total_cases integer not null default 0,
    runtime_ms integer,
    memory_kb integer,
    error_message text,
    submitted_at timestamp not null default now()
);

-- 12. submission_test_results
create table if not exists public.submission_test_results (
    sub_test_result_id serial primary key,
    submission_id integer not null references public.submissions(submission_id) on delete cascade,
    test_case_id integer not null references public.test_cases(test_case_id) on delete cascade,
    actual_output text,
    is_passed boolean not null default false,
    runtime_ms integer,
    unique (submission_id, test_case_id)
);

-- 13. evaluation_results
create table if not exists public.evaluation_results (
    evaluation_id serial primary key,
    submission_id integer not null unique references public.submissions(submission_id) on delete cascade,
    evaluation_method varchar(30) not null
        check (evaluation_method in ('EXACT_MATCH', 'LLM_SEMANTIC', 'FAILED')),
    semantic_similarity float,
    library_compliant boolean not null default true,
    logic_similarity float,
    code_quality_score float,
    final_score float not null default 0.0,
    ai_feedback text,
    evaluated_at timestamp not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes for foreign keys (Postgres does not create these automatically)
-- ---------------------------------------------------------------------------
create index if not exists idx_users_role_id on public.users(role_id);
create index if not exists idx_exams_instructor_id on public.exams(instructor_id);
create index if not exists idx_exam_whitelists_exam_id on public.exam_whitelists(exam_id);
create index if not exists idx_exam_whitelists_student_id on public.exam_whitelists(student_id);
create index if not exists idx_problems_instructor_id on public.problems(instructor_id);
create index if not exists idx_problems_reference_language_id on public.problems(reference_language_id);
create index if not exists idx_problem_languages_problem_id on public.problem_languages(problem_id);
create index if not exists idx_problem_languages_language_id on public.problem_languages(language_id);
create index if not exists idx_problem_libraries_problem_id on public.problem_libraries(problem_id);
create index if not exists idx_exam_problems_exam_id on public.exam_problems(exam_id);
create index if not exists idx_exam_problems_problem_id on public.exam_problems(problem_id);
create index if not exists idx_test_cases_problem_id on public.test_cases(problem_id);
create index if not exists idx_submissions_exam_problem_id on public.submissions(exam_problem_id);
create index if not exists idx_submissions_student_id on public.submissions(student_id);
create index if not exists idx_submissions_language_id on public.submissions(language_id);
create index if not exists idx_submission_test_results_submission_id on public.submission_test_results(submission_id);
create index if not exists idx_submission_test_results_test_case_id on public.submission_test_results(test_case_id);

-- ---------------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------------
insert into public.roles (role_name, description) values
    ('SUPER_ADMIN', 'ผู้ดูแลระบบสูงสุด จัดการบัญชีผู้ใช้ บทบาท และสถานะเซิร์ฟเวอร์'),
    ('INSTRUCTOR', 'อาจารย์ผู้สอน จัดการคลังโจทย์ รอบสอบ และดูรายงานผลคะแนน'),
    ('STUDENT', 'นิสิตผู้เข้าสอบ ทำข้อสอบ ทดสอบโค้ด และดูผลประเมิน')
on conflict (role_name) do nothing;

insert into public.languages (language_code, display_name, version) values
    ('PYTHON_3_12', 'Python', '3.12'),
    ('CPP_17', 'C++', '17'),
    ('JAVA_17', 'Java', '17'),
    ('C_11', 'C', '11')
on conflict (language_code) do nothing;

-- ---------------------------------------------------------------------------
-- Row Level Security: deny direct table access to API roles
-- ---------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.languages enable row level security;
alter table public.users enable row level security;
alter table public.exams enable row level security;
alter table public.exam_whitelists enable row level security;
alter table public.problems enable row level security;
alter table public.problem_languages enable row level security;
alter table public.problem_libraries enable row level security;
alter table public.exam_problems enable row level security;
alter table public.test_cases enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_test_results enable row level security;
alter table public.evaluation_results enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Authentication functions (bcrypt via pgcrypto, hash never leaves Postgres)
-- ---------------------------------------------------------------------------
create or replace function public.ipass_register(
    p_email text,
    p_password text,
    p_fullname text,
    p_student_no text default null
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role_id integer;
    v_email text := lower(btrim(coalesce(p_email, '')));
    v_fullname text := btrim(coalesce(p_fullname, ''));
    v_student_no text := nullif(btrim(coalesce(p_student_no, '')), '');
    v_user public.users;
begin
    if v_email !~ '^[a-z0-9._%+-]+@msu\.ac\.th$' then
        raise exception 'invalid_email';
    end if;

    if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
        raise exception 'weak_password';
    end if;

    if v_fullname = '' then
        raise exception 'invalid_fullname';
    end if;

    select role_id into v_role_id from public.roles where role_name = 'STUDENT';

    if v_role_id is null then
        raise exception 'role_missing';
    end if;

    if exists (select 1 from public.users where email = v_email) then
        raise exception 'email_exists';
    end if;

    if v_student_no is not null
       and exists (select 1 from public.users where student_no = v_student_no) then
        raise exception 'student_no_exists';
    end if;

    insert into public.users (role_id, student_no, email, password_hash, fullname)
    values (
        v_role_id,
        v_student_no,
        v_email,
        extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
        v_fullname
    )
    returning * into v_user;

    return jsonb_build_object(
        'user_id', v_user.user_id,
        'email', v_user.email,
        'fullname', v_user.fullname,
        'student_no', v_user.student_no,
        'role', 'STUDENT',
        'status', v_user.status
    );
end;
$$;

create or replace function public.ipass_login(
    p_email text,
    p_password text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user public.users;
    v_role text;
begin
    select * into v_user
    from public.users
    where email = lower(btrim(coalesce(p_email, '')));

    if v_user.user_id is null or v_user.password_hash is null then
        return null;
    end if;

    if extensions.crypt(coalesce(p_password, ''), v_user.password_hash) <> v_user.password_hash then
        return null;
    end if;

    if v_user.status <> 'ACTIVE' then
        raise exception 'account_suspended';
    end if;

    select role_name into v_role from public.roles where role_id = v_user.role_id;

    update public.users
    set last_login_at = now(), updated_at = now()
    where user_id = v_user.user_id;

    return jsonb_build_object(
        'user_id', v_user.user_id,
        'email', v_user.email,
        'fullname', v_user.fullname,
        'student_no', v_user.student_no,
        'role', v_role,
        'status', v_user.status
    );
end;
$$;

revoke all on function public.ipass_register(text, text, text, text) from public;
revoke all on function public.ipass_login(text, text) from public;
grant execute on function public.ipass_register(text, text, text, text) to anon, authenticated;
grant execute on function public.ipass_login(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
