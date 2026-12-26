from typing import Optional
import datetime
import decimal

from sqlalchemy import BigInteger, Boolean, CheckConstraint, DateTime, ForeignKeyConstraint, Index, Integer, Numeric, PrimaryKeyConstraint, String, Text, UniqueConstraint, text
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

class Base(DeclarativeBase):
    pass


class Languages(Base):
    __tablename__ = 'languages'
    __table_args__ = (
        PrimaryKeyConstraint('language_id', name='languages_pkey'),
        UniqueConstraint('language_code', name='languages_language_code_key'),
        {'schema': 'public'}
    )

    language_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    language_code: Mapped[str] = mapped_column(String(30), nullable=False)
    display_name: Mapped[str] = mapped_column(String(50), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('true'))
    version: Mapped[Optional[str]] = mapped_column(String(30))

    problems: Mapped[list['Problems']] = relationship('Problems', back_populates='reference_language')
    problem_languages: Mapped[list['ProblemLanguages']] = relationship('ProblemLanguages', back_populates='language')
    submissions: Mapped[list['Submissions']] = relationship('Submissions', back_populates='language')


class Roles(Base):
    __tablename__ = 'roles'
    __table_args__ = (
        PrimaryKeyConstraint('role_id', name='roles_pkey'),
        UniqueConstraint('role_name', name='roles_role_name_key'),
        {'schema': 'public'}
    )

    role_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    role_name: Mapped[str] = mapped_column(String(30), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)

    users: Mapped[list['Users']] = relationship('Users', back_populates='role')


class Users(Base):
    __tablename__ = 'users'
    __table_args__ = (
        CheckConstraint("status::text = ANY (ARRAY['ACTIVE'::character varying, 'SUSPENDED'::character varying]::text[])", name='users_status_check'),
        ForeignKeyConstraint(['role_id'], ['public.roles.role_id'], ondelete='RESTRICT', name='users_role_id_fkey'),
        PrimaryKeyConstraint('user_id', name='users_pkey'),
        UniqueConstraint('email', name='users_email_key'),
        UniqueConstraint('google_sub', name='users_google_sub_key'),
        UniqueConstraint('student_no', name='users_student_no_key'),
        Index('idx_users_role_id', 'role_id'),
        {'schema': 'public'}
    )

    user_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    role_id: Mapped[int] = mapped_column(Integer, nullable=False)
    email: Mapped[str] = mapped_column(String(100), nullable=False)
    fullname: Mapped[str] = mapped_column(String(150), nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default=text("'ACTIVE'::character varying"))
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    updated_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    student_no: Mapped[Optional[str]] = mapped_column(String(20))
    password_hash: Mapped[Optional[str]] = mapped_column(String(255))
    google_sub: Mapped[Optional[str]] = mapped_column(String(255))
    last_login_at: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(True))

    role: Mapped['Roles'] = relationship('Roles', back_populates='users')
    courses: Mapped[list['Courses']] = relationship('Courses', back_populates='instructor')
    problems: Mapped[list['Problems']] = relationship('Problems', back_populates='instructor')
    exams: Mapped[list['Exams']] = relationship('Exams', back_populates='instructor')
    user_courses: Mapped[list['UserCourses']] = relationship('UserCourses', back_populates='user')
    exam_whitelists: Mapped[list['ExamWhitelists']] = relationship('ExamWhitelists', back_populates='student')
    submissions: Mapped[list['Submissions']] = relationship('Submissions', back_populates='student')


class Courses(Base):
    __tablename__ = 'courses'
    __table_args__ = (
        ForeignKeyConstraint(['instructor_id'], ['public.users.user_id'], ondelete='RESTRICT', name='courses_instructor_id_fkey'),
        PrimaryKeyConstraint('course_id', name='courses_pkey'),
        Index('idx_courses_instructor_id', 'instructor_id'),
        {'schema': 'public'}
    )

    course_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    instructor_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    course_code: Mapped[str] = mapped_column(String(20), nullable=False)
    course_name: Mapped[str] = mapped_column(String(150), nullable=False)
    semester: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))

    instructor: Mapped['Users'] = relationship('Users', back_populates='courses')
    exams: Mapped[list['Exams']] = relationship('Exams', back_populates='course')
    user_courses: Mapped[list['UserCourses']] = relationship('UserCourses', back_populates='course')


class Problems(Base):
    __tablename__ = 'problems'
    __table_args__ = (
        CheckConstraint("library_constraint_mode::text = ANY (ARRAY['UNRESTRICTED'::character varying, 'NO_LIBRARY'::character varying, 'STANDARD_ONLY'::character varying]::text[])", name='problems_library_constraint_mode_check'),
        CheckConstraint('semantic_threshold >= 0::numeric AND semantic_threshold <= 100::numeric', name='problems_semantic_threshold_check'),
        ForeignKeyConstraint(['instructor_id'], ['public.users.user_id'], ondelete='RESTRICT', name='problems_instructor_id_fkey'),
        ForeignKeyConstraint(['reference_language_id'], ['public.languages.language_id'], ondelete='RESTRICT', name='problems_reference_language_id_fkey'),
        PrimaryKeyConstraint('problem_id', name='problems_pkey'),
        UniqueConstraint('problem_code', name='problems_problem_code_key'),
        Index('idx_problems_instructor_id', 'instructor_id'),
        {'schema': 'public'}
    )

    problem_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    instructor_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    reference_language_id: Mapped[int] = mapped_column(Integer, nullable=False)
    problem_code: Mapped[str] = mapped_column(String(30), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    statement: Mapped[str] = mapped_column(Text, nullable=False)
    max_score: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('100.00'))
    time_limit_sec: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('2.00'))
    memory_limit_mb: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('256'))
    library_constraint_mode: Mapped[str] = mapped_column(String(30), nullable=False, server_default=text("'UNRESTRICTED'::character varying"))
    semantic_threshold: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('95.00'))
    reference_solution: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    updated_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    category: Mapped[Optional[str]] = mapped_column(String(100))
    input_description: Mapped[Optional[str]] = mapped_column(Text)
    output_description: Mapped[Optional[str]] = mapped_column(Text)

    instructor: Mapped['Users'] = relationship('Users', back_populates='problems')
    reference_language: Mapped['Languages'] = relationship('Languages', back_populates='problems')
    problem_languages: Mapped[list['ProblemLanguages']] = relationship('ProblemLanguages', back_populates='problem')
    problem_libraries: Mapped[list['ProblemLibraries']] = relationship('ProblemLibraries', back_populates='problem')
    test_cases: Mapped[list['TestCases']] = relationship('TestCases', back_populates='problem')
    exam_problems: Mapped[list['ExamProblems']] = relationship('ExamProblems', back_populates='problem')


class Exams(Base):
    __tablename__ = 'exams'
    __table_args__ = (
        CheckConstraint('closes_at > opens_at', name='chk_exam_time'),
        CheckConstraint("status::text = ANY (ARRAY['DRAFT'::character varying, 'OPEN'::character varying, 'CLOSED'::character varying]::text[])", name='exams_status_check'),
        ForeignKeyConstraint(['course_id'], ['public.courses.course_id'], ondelete='CASCADE', name='exams_course_id_fkey'),
        ForeignKeyConstraint(['instructor_id'], ['public.users.user_id'], ondelete='RESTRICT', name='exams_instructor_id_fkey'),
        PrimaryKeyConstraint('exam_id', name='exams_pkey'),
        Index('idx_exams_course_approved', 'course_id', 'is_approved'),
        {'schema': 'public'}
    )

    exam_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    instructor_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('true'))
    opens_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    closes_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False)
    allow_review: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('false'))
    leaderboard_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('true'))
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default=text("'DRAFT'::character varying"))
    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    updated_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    course_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    is_approved: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('false'))
    description: Mapped[Optional[str]] = mapped_column(Text)
    room_code: Mapped[Optional[str]] = mapped_column(String(50))

    course: Mapped['Courses'] = relationship('Courses', back_populates='exams')
    instructor: Mapped['Users'] = relationship('Users', back_populates='exams')
    exam_problems: Mapped[list['ExamProblems']] = relationship('ExamProblems', back_populates='exam')
    exam_whitelists: Mapped[list['ExamWhitelists']] = relationship('ExamWhitelists', back_populates='exam')


class ProblemLanguages(Base):
    __tablename__ = 'problem_languages'
    __table_args__ = (
        ForeignKeyConstraint(['language_id'], ['public.languages.language_id'], ondelete='RESTRICT', name='problem_languages_language_id_fkey'),
        ForeignKeyConstraint(['problem_id'], ['public.problems.problem_id'], ondelete='CASCADE', name='problem_languages_problem_id_fkey'),
        PrimaryKeyConstraint('problem_lang_id', name='problem_languages_pkey'),
        UniqueConstraint('problem_id', 'language_id', name='uq_problem_languages'),
        {'schema': 'public'}
    )

    problem_lang_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    problem_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    language_id: Mapped[int] = mapped_column(Integer, nullable=False)

    language: Mapped['Languages'] = relationship('Languages', back_populates='problem_languages')
    problem: Mapped['Problems'] = relationship('Problems', back_populates='problem_languages')


class ProblemLibraries(Base):
    __tablename__ = 'problem_libraries'
    __table_args__ = (
        CheckConstraint("rule_type::text = ANY (ARRAY['ALLOWED'::character varying, 'FORBIDDEN'::character varying]::text[])", name='problem_libraries_rule_type_check'),
        ForeignKeyConstraint(['problem_id'], ['public.problems.problem_id'], ondelete='CASCADE', name='problem_libraries_problem_id_fkey'),
        PrimaryKeyConstraint('problem_lib_id', name='problem_libraries_pkey'),
        UniqueConstraint('problem_id', 'library_name', name='uq_problem_library'),
        {'schema': 'public'}
    )

    problem_lib_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    problem_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    library_name: Mapped[str] = mapped_column(String(100), nullable=False)
    rule_type: Mapped[str] = mapped_column(String(20), nullable=False)

    problem: Mapped['Problems'] = relationship('Problems', back_populates='problem_libraries')


class TestCases(Base):
    __tablename__ = 'test_cases'
    __table_args__ = (
        ForeignKeyConstraint(['problem_id'], ['public.problems.problem_id'], ondelete='CASCADE', name='test_cases_problem_id_fkey'),
        PrimaryKeyConstraint('test_case_id', name='test_cases_pkey'),
        Index('idx_test_cases_problem_public', 'problem_id', 'is_public'),
        {'schema': 'public'}
    )

    test_case_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    problem_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    input_data: Mapped[str] = mapped_column(Text, nullable=False)
    expected_output: Mapped[str] = mapped_column(Text, nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('false'))
    score_weight: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('10.00'))
    order_no: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('1'))

    problem: Mapped['Problems'] = relationship('Problems', back_populates='test_cases')
    submission_test_results: Mapped[list['SubmissionTestResults']] = relationship('SubmissionTestResults', back_populates='test_case')


class UserCourses(Base):
    __tablename__ = 'user_courses'
    __table_args__ = (
        ForeignKeyConstraint(['course_id'], ['public.courses.course_id'], ondelete='CASCADE', name='user_courses_course_id_fkey'),
        ForeignKeyConstraint(['user_id'], ['public.users.user_id'], ondelete='CASCADE', name='user_courses_user_id_fkey'),
        PrimaryKeyConstraint('user_course_id', name='user_courses_pkey'),
        UniqueConstraint('user_id', 'course_id', name='uq_user_courses'),
        Index('idx_user_courses_course_id', 'course_id'),
        {'schema': 'public'}
    )

    user_course_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    course_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    enrolled_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))

    course: Mapped['Courses'] = relationship('Courses', back_populates='user_courses')
    user: Mapped['Users'] = relationship('Users', back_populates='user_courses')


class ExamProblems(Base):
    __tablename__ = 'exam_problems'
    __table_args__ = (
        ForeignKeyConstraint(['exam_id'], ['public.exams.exam_id'], ondelete='CASCADE', name='exam_problems_exam_id_fkey'),
        ForeignKeyConstraint(['problem_id'], ['public.problems.problem_id'], ondelete='RESTRICT', name='exam_problems_problem_id_fkey'),
        PrimaryKeyConstraint('exam_problem_id', name='exam_problems_pkey'),
        UniqueConstraint('exam_id', 'problem_id', name='uq_exam_problems'),
        {'schema': 'public'}
    )

    exam_problem_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    exam_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    problem_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    assigned_score: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('100.00'))
    order_no: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('1'))

    exam: Mapped['Exams'] = relationship('Exams', back_populates='exam_problems')
    problem: Mapped['Problems'] = relationship('Problems', back_populates='exam_problems')
    submissions: Mapped[list['Submissions']] = relationship('Submissions', back_populates='exam_problem')


class ExamWhitelists(Base):
    __tablename__ = 'exam_whitelists'
    __table_args__ = (
        ForeignKeyConstraint(['exam_id'], ['public.exams.exam_id'], ondelete='CASCADE', name='exam_whitelists_exam_id_fkey'),
        ForeignKeyConstraint(['student_id'], ['public.users.user_id'], ondelete='SET NULL', name='exam_whitelists_student_id_fkey'),
        PrimaryKeyConstraint('whitelist_id', name='exam_whitelists_pkey'),
        UniqueConstraint('exam_id', 'student_email', name='uq_exam_whitelist_email'),
        Index('idx_exam_whitelists_exam_id', 'exam_id'),
        {'schema': 'public'}
    )

    whitelist_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    exam_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    student_email: Mapped[str] = mapped_column(String(100), nullable=False)
    added_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    student_id: Mapped[Optional[int]] = mapped_column(BigInteger)

    exam: Mapped['Exams'] = relationship('Exams', back_populates='exam_whitelists')
    student: Mapped[Optional['Users']] = relationship('Users', back_populates='exam_whitelists')


class Submissions(Base):
    __tablename__ = 'submissions'
    __table_args__ = (
        CheckConstraint("status::text = ANY (ARRAY['PENDING'::character varying, 'RUNNING'::character varying, 'AC'::character varying, 'WA'::character varying, 'RE'::character varying, 'CE'::character varying, 'TLE'::character varying]::text[])", name='submissions_status_check'),
        ForeignKeyConstraint(['exam_problem_id'], ['public.exam_problems.exam_problem_id'], ondelete='CASCADE', name='submissions_exam_problem_id_fkey'),
        ForeignKeyConstraint(['language_id'], ['public.languages.language_id'], ondelete='RESTRICT', name='submissions_language_id_fkey'),
        ForeignKeyConstraint(['student_id'], ['public.users.user_id'], ondelete='CASCADE', name='submissions_student_id_fkey'),
        PrimaryKeyConstraint('submission_id', name='submissions_pkey'),
        Index('idx_submissions_exam_problem_student', 'exam_problem_id', 'student_id'),
        Index('idx_submissions_status', 'status'),
        {'schema': 'public'}
    )

    submission_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    exam_problem_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    student_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    language_id: Mapped[int] = mapped_column(Integer, nullable=False)
    attempt_no: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('1'))
    source_code: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, server_default=text("'PENDING'::character varying"))
    passed_cases: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('0'))
    total_cases: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text('0'))
    submitted_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    runtime_ms: Mapped[Optional[int]] = mapped_column(Integer)
    memory_kb: Mapped[Optional[int]] = mapped_column(Integer)
    error_message: Mapped[Optional[str]] = mapped_column(Text)

    exam_problem: Mapped['ExamProblems'] = relationship('ExamProblems', back_populates='submissions')
    language: Mapped['Languages'] = relationship('Languages', back_populates='submissions')
    student: Mapped['Users'] = relationship('Users', back_populates='submissions')
    evaluation_results: Mapped['EvaluationResults'] = relationship('EvaluationResults', uselist=False, back_populates='submission')
    submission_test_results: Mapped[list['SubmissionTestResults']] = relationship('SubmissionTestResults', back_populates='submission')


class EvaluationResults(Base):
    __tablename__ = 'evaluation_results'
    __table_args__ = (
        CheckConstraint("evaluation_method::text = ANY (ARRAY['EXACT_MATCH'::character varying, 'AI_SEMANTIC'::character varying, 'HYBRID'::character varying]::text[])", name='evaluation_results_evaluation_method_check'),
        ForeignKeyConstraint(['submission_id'], ['public.submissions.submission_id'], ondelete='CASCADE', name='evaluation_results_submission_id_fkey'),
        PrimaryKeyConstraint('evaluation_id', name='evaluation_results_pkey'),
        UniqueConstraint('submission_id', name='evaluation_results_submission_id_key'),
        {'schema': 'public'}
    )

    evaluation_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    submission_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    evaluation_method: Mapped[str] = mapped_column(String(30), nullable=False, server_default=text("'HYBRID'::character varying"))
    library_compliant: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('true'))
    final_score: Mapped[decimal.Decimal] = mapped_column(Numeric(5, 2), nullable=False, server_default=text('0.00'))
    evaluated_at: Mapped[datetime.datetime] = mapped_column(DateTime(True), nullable=False, server_default=text('now()'))
    semantic_similarity: Mapped[Optional[decimal.Decimal]] = mapped_column(Numeric(5, 2))
    logic_similarity: Mapped[Optional[decimal.Decimal]] = mapped_column(Numeric(5, 2))
    code_quality_score: Mapped[Optional[decimal.Decimal]] = mapped_column(Numeric(5, 2))
    ai_feedback: Mapped[Optional[str]] = mapped_column(Text)

    submission: Mapped['Submissions'] = relationship('Submissions', back_populates='evaluation_results')


class SubmissionTestResults(Base):
    __tablename__ = 'submission_test_results'
    __table_args__ = (
        ForeignKeyConstraint(['submission_id'], ['public.submissions.submission_id'], ondelete='CASCADE', name='submission_test_results_submission_id_fkey'),
        ForeignKeyConstraint(['test_case_id'], ['public.test_cases.test_case_id'], ondelete='CASCADE', name='submission_test_results_test_case_id_fkey'),
        PrimaryKeyConstraint('sub_test_result_id', name='submission_test_results_pkey'),
        UniqueConstraint('submission_id', 'test_case_id', name='uq_submission_test_case'),
        {'schema': 'public'}
    )

    sub_test_result_id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    submission_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    test_case_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    is_passed: Mapped[bool] = mapped_column(Boolean, nullable=False, server_default=text('false'))
    actual_output: Mapped[Optional[str]] = mapped_column(Text)
    runtime_ms: Mapped[Optional[int]] = mapped_column(Integer)

    submission: Mapped['Submissions'] = relationship('Submissions', back_populates='submission_test_results')
    test_case: Mapped['TestCases'] = relationship('TestCases', back_populates='submission_test_results')
