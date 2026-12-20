/**
 * ชุดทดสอบ End-to-End User Journeys ของระบบห้องเรียน IPASS
 * รันด้วย: node classroom.test.cjs
 * ใช้ Mock สำหรับ Supabase RPC, Docker Runner และ LLM API (ไม่แตะข้อมูลจริง)
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const Module = require("node:module");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { PassThrough } = require("node:stream");
const ts = require("typescript");

process.env.SUPABASE_URL = "https://classroom.invalid";
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_fixture";
process.env.NEXTAUTH_SECRET = "integration-only";
process.env.NODE_ENV = "development";

// จำลองสถานะฐานข้อมูลในหน่วยความจำ
const mockBoard = {
  courses: [],
  members: [],
  languages: [
    {
      language_id: 1,
      language_code: "python3",
      display_name: "Python",
      version: "3.12",
    },
    {
      language_id: 2,
      language_code: "cpp17",
      display_name: "C++",
      version: "GCC 13",
    },
    {
      language_id: 3,
      language_code: "c11",
      display_name: "C",
      version: "GCC 13",
    },
    {
      language_id: 4,
      language_code: "java17",
      display_name: "Java",
      version: "OpenJDK 17",
    },
  ],
  problems: [],
  exams: [],
  attempts: [],
};

let boardVersion = 0;
let nextCourseId = 1;
let nextProblemId = 1;
let nextExamId = 1;

const registeredUsers = new Map();

// Mock Supabase RPC transport
async function mockSupabaseRpc(url, options) {
  if (url === "https://classroom.invalid/rest/v1/rpc/ipass_register") {
    const body = JSON.parse(options.body);
    if (registeredUsers.has(body.p_email)) {
      return Response.json({ message: "email_exists" }, { status: 400 });
    }
    const createdUser = {
      user_id: registeredUsers.size + 100,
      email: body.p_email,
      fullname: body.p_fullname,
      student_no: body.p_student_no,
      role: "STUDENT",
      status: "ACTIVE",
    };
    registeredUsers.set(body.p_email, createdUser);
    return Response.json(createdUser);
  }

  assert.equal(url, "https://classroom.invalid/rest/v1/rpc/ipass_classroom_v1");

  const {
    p_action: action,
    p_email: email,
    p_data: data,
    p_proof: proof,
  } = JSON.parse(options.body);

  assert.match(proof, /^[a-f0-9]{64}$/);

  const boardReply = () =>
    Response.json({ board: mockBoard, version: String(boardVersion) });

  if (action === "board") {
    return boardReply();
  }

  if (action === "save") {
    assert.equal(data.version, String(boardVersion++));
    const change = data.change;

    switch (change.kind) {
      case "course":
        mockBoard.courses.push({
          ...change.data,
          course_id: nextCourseId++,
        });
        break;
      case "member":
        if (change.remove) {
          mockBoard.members = mockBoard.members.filter(
            (member) =>
              !(
                member.course_id === change.course_id &&
                member.email === change.email
              ),
          );
        } else {
          mockBoard.members.push({
            email: change.email,
            course_id: change.course_id,
            fullname: "Student",
            student_no: null,
          });
        }
        break;
      case "problem":
        if (change.id) {
          mockBoard.problems = mockBoard.problems.map((problem) =>
            problem.problem_id === change.id
              ? { ...change.data, problem_id: change.id }
              : problem,
          );
        } else {
          mockBoard.problems.push({
            ...change.data,
            problem_id: nextProblemId++,
          });
        }
        break;
      case "delete":
        mockBoard.problems = mockBoard.problems.filter(
          (problem) => problem.problem_id !== change.id,
        );
        break;
      case "exam":
        if (change.id) {
          mockBoard.exams = mockBoard.exams.map((exam) =>
            exam.exam_id === change.id
              ? { ...change.data, exam_id: change.id }
              : exam,
          );
        } else {
          mockBoard.exams.push({
            ...change.data,
            exam_id: nextExamId++,
          });
        }
        break;
      default:
        assert.fail(`Unexpected action kind: ${change.kind}`);
    }

    return boardReply();
  }

  if (action === "courses") {
    const requestedCourseId = data.course;
    let alreadyEnrolled = false;

    if (requestedCourseId) {
      const courseExists = mockBoard.courses.some(
        (course) => course.course_id === requestedCourseId,
      );
      if (courseExists) {
        const exists = mockBoard.members.some(
          (member) =>
            member.course_id === requestedCourseId && member.email === email,
        );
        if (exists) {
          alreadyEnrolled = true;
        } else {
          mockBoard.members.push({
            email,
            course_id: requestedCourseId,
            fullname: "Student",
            student_no: null,
          });
        }
      }
    }

    const enrolledCourses = mockBoard.courses.filter((course) => {
      const isMember = mockBoard.members.some(
        (member) =>
          member.course_id === course.course_id && member.email === email,
      );
      const matchesFilter =
        !requestedCourseId || course.course_id === requestedCourseId;
      return isMember && matchesFilter;
    });

    const rows = enrolledCourses.map((course) => {
      const visibleExams = mockBoard.exams.filter((exam) => {
        const isVisibleStatus = exam.is_approved && exam.status === "OPEN";
        const isAllowedStudent = exam.is_public || exam.emails.includes(email);
        return (
          exam.course_id === course.course_id &&
          isVisibleStatus &&
          isAllowedStudent
        );
      });

      return {
        ...course,
        teacher: "Instructor",
        exams: visibleExams,
      };
    });

    return Response.json({ alreadyEnrolled, rows });
  }

  if (action === "exam") {
    const isEnrolled = mockBoard.members.some(
      (member) => member.course_id === data.course && member.email === email,
    );
    const exam = mockBoard.exams.find(
      (item) => item.exam_id === data.exam && item.course_id === data.course,
    );
    const isAllowed =
      exam &&
      exam.is_approved &&
      exam.status === "OPEN" &&
      (exam.is_public || exam.emails.includes(email));

    if (!isEnrolled || !isAllowed) {
      return Response.json(null);
    }

    const questions = exam.items.map((item, idx) => {
      const problem = mockBoard.problems.find(
        (candidate) => candidate.problem_id === item.problem_id,
      );
      return {
        ...problem,
        id: idx + 1,
        points: item.assigned_score,
        languages: mockBoard.languages.filter((lang) =>
          problem.languages.includes(lang.language_id),
        ),
        cases: problem.cases.map((testCase, caseIndex) => ({
          ...testCase,
          test_case_id: caseIndex + 1,
        })),
        last: null,
      };
    });

    let submissionId = 0;
    if (data.answer?.review) {
      const question = questions.find((q) => q.id === data.answer.problem);
      const mappedCode =
        data.answer.language === "java21"
          ? "java17"
          : data.answer.language === "c17"
            ? "c11"
            : data.answer.language;
      const supportsLanguage = question?.languages.some(
        (lang) => lang.language_code === mappedCode,
      );
      if (!supportsLanguage) {
        return Response.json(null);
      }

      submissionId = mockBoard.attempts.length + 1;
      mockBoard.attempts.unshift({
        submission_id: submissionId,
        exam_id: exam.exam_id,
        problem_id: exam.items[0].problem_id,
        status: "PENDING",
        source_code: data.answer.sourceCode,
      });
    }

    return Response.json({
      paper: {
        title: exam.title,
        end: Date.parse(`${exam.closes_at}+07:00`),
        questions,
      },
      submission: submissionId,
    });
  }

  assert.equal(action, "finish");
  assert.equal(data.out.results[0].test_case_id, 1);
  const targetAttempt = mockBoard.attempts.find(
    (attempt) => attempt.submission_id === data.submission,
  );
  Object.assign(targetAttempt, data.out);
  return Response.json(true);
}

// ติดตั้ง TypeScript loader และ Mock module loader สำหรับทดสอบฝั่งเซิร์ฟเวอร์
let currentSessionUser = {
  id: "1",
  role: "INSTRUCTOR",
  email: "t@msu.ac.th",
  name: "Instructor",
};

let mockDockerBehavior = {
  exitCode: 0,
  stdout: "1",
  delayMs: 0,
};

let mockLlmResponse = () =>
  Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: {
          content: JSON.stringify({
            logic_similarity: 100,
            output_similarity: 100,
            case_percentages: [100, 100],
            confident: true,
            library_compliant: true,
          }),
        },
      },
    ],
  });

const originalModuleLoad = Module._load;
Module._load = function (request, ...rest) {
  if (
    request === "server-only" ||
    request === "../../auth" ||
    request === "../../../../auth"
  ) {
    return {};
  }
  if (request === "next-auth") {
    return {
      getServerSession: async () =>
        currentSessionUser ? { user: currentSessionUser } : null,
    };
  }
  if (request === "node:child_process") {
    return {
      spawn(command) {
        const child = new EventEmitter();
        child.stdout = new PassThrough();
        child.stderr = new PassThrough();
        child.stdin = new PassThrough();
        child.kill = () => {
          child.emit("close", null);
        };

        if (command === "docker") {
          const behavior = { ...mockDockerBehavior };
          setTimeout(() => {
            if (behavior.stdout) {
              child.stdout.write(behavior.stdout);
            }
            child.emit("close", behavior.exitCode);
          }, behavior.delayMs);
        }
        return child;
      },
    };
  }
  return originalModuleLoad.call(this, request, ...rest);
};

require.extensions[".ts"] = (moduleObj, filename) => {
  const source = fs.readFileSync(filename, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { target: 9, module: 1, esModuleInterop: true },
  });
  moduleObj._compile(transpiled.outputText, filename);
};

global.fetch = async (url, options) => {
  if (url === "http://localhost/chat/completions") {
    return mockLlmResponse();
  }
  return mockSupabaseRpc(url, options);
};

const { instructorBoard } = require("./app/dashboard/store");
const { saveBoard } = require("./app/dashboard/actions");
const { studentCourses } = require("./lib/student-courses");
const { languageName } = require("./lib/language-name");
const { accessExam, publicPaper, finishExam } = require("./lib/live-exam");
const { POST: examRunPost } = require("./app/api/exam/run/route");
const { POST: joinCoursePost } = require("./app/api/courses/join/route");
const { POST: registerPost } = require("./app/api/register/route");

async function runAllJourneys() {
  const teacherUser = {
    id: "1",
    role: "INSTRUCTOR",
    email: "t@msu.ac.th",
    name: "Instructor",
  };
  const studentUser = {
    id: "2",
    role: "STUDENT",
    email: "s@msu.ac.th",
    name: "Student A",
  };
  const nonWhitelistedStudent = {
    id: "3",
    role: "STUDENT",
    email: "n@msu.ac.th",
    name: "Student B",
  };

  // =========================================================================
  // Journey 1: สมัครสมาชิก (POST /api/register) + Validation
  // =========================================================================
  async function callRegister(payload) {
    return registerPost(
      new Request("http://localhost/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );
  }

  assert.equal(
    (
      await callRegister({
        studentNo: "65011212001",
        email: "wrong@gmail.com",
        fullname: "สมชาย",
        password: "password123",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await callRegister({
        studentNo: "123",
        email: "123@msu.ac.th",
        fullname: "สมชาย",
        password: "password123",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await callRegister({
        studentNo: "65011212001",
        email: "65011212001@msu.ac.th",
        fullname: "สมชาย",
        password: "short",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await callRegister({
        studentNo: "65011212001",
        email: "65011212001@msu.ac.th",
        fullname: "   ",
        password: "password123",
      })
    ).status,
    400,
  );

  const registerOk = await callRegister({
    studentNo: "65011212001",
    email: "65011212001@msu.ac.th",
    fullname: "สมชาย ใจดี",
    password: "password123",
  });
  assert.equal(registerOk.status, 201);
  assert.equal((await registerOk.json()).user.role, "STUDENT");

  const registerDuplicate = await callRegister({
    studentNo: "65011212001",
    email: "65011212001@msu.ac.th",
    fullname: "สมชาย ใจดี",
    password: "password123",
  });
  assert.equal(registerDuplicate.status, 409);
  console.log("Journey 1: registration validation & duplicate check OK");

  // =========================================================================
  // Journey 2: อาจารย์สร้างรายวิชา + นิสิตเข้าร่วมด้วยรหัส (POST /api/courses/join)
  // =========================================================================
  currentSessionUser = teacherUser;
  let board = await instructorBoard();

  async function save(kind, data, id) {
    const response = await saveBoard(board.revision, { kind, data, id });
    assert(!response.error, response.error);
    board = response.board;
  }

  await save("course", {
    course_code: "cpe123",
    course_name: "Test",
    semester: "1/2569",
  });
  const courseId = board.courses[0].course_id;
  assert.equal(courseId, 1);

  // ป้องกันการสร้างรหัสวิชาซ้ำในภาคเรียนเดียวกัน
  const duplicateCourseRes = await saveBoard(board.revision, {
    kind: "course",
    data: {
      course_code: "CPE123",
      course_name: "Duplicate",
      semester: "1/2569",
    },
  });
  assert.equal(duplicateCourseRes.error, "มีรหัสวิชานี้ในภาคเรียนที่เลือกแล้ว");

  const validJoinCode = board.joinCodes[courseId];

  // ทดสอบ POST /api/courses/join ทุกเงื่อนไขสิทธิ์และรหัส
  currentSessionUser = null;
  assert.equal(
    (
      await joinCoursePost(
        new Request("http://localhost/api/courses/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: validJoinCode }),
        }),
      )
    ).status,
    401,
  );

  currentSessionUser = teacherUser;
  assert.equal(
    (
      await joinCoursePost(
        new Request("http://localhost/api/courses/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: validJoinCode }),
        }),
      )
    ).status,
    403,
  );

  currentSessionUser = studentUser;
  assert.equal(
    (
      await joinCoursePost(
        new Request("http://localhost/api/courses/join", {
          method: "POST",
          headers: { "Content-Type": "text/plain" },
          body: "hello",
        }),
      )
    ).status,
    415,
  );
  assert.equal(
    (
      await joinCoursePost(
        new Request("http://localhost/api/courses/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: "1-000000000000" }),
        }),
      )
    ).status,
    404,
  );

  const firstJoin = await joinCoursePost(
    new Request("http://localhost/api/courses/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: validJoinCode }),
    }),
  );
  assert.equal(firstJoin.status, 200);
  const firstJoinData = await firstJoin.json();
  assert.equal(firstJoinData.alreadyEnrolled, false);
  assert.equal(firstJoinData.course.courseCode, "CPE123");

  const secondJoin = await joinCoursePost(
    new Request("http://localhost/api/courses/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: validJoinCode }),
    }),
  );
  assert.equal((await secondJoin.json()).alreadyEnrolled, true);

  await studentCourses(nonWhitelistedStudent, validJoinCode);
  currentSessionUser = teacherUser;
  board = await instructorBoard();
  console.log("Journey 2: course creation & join API OK");

  // =========================================================================
  // Journey 3: คลังโจทย์, ลบโจทย์, สร้าง/อนุมัติรอบสอบ, Whitelist และเวลาไทย
  // =========================================================================
  await save("problem", {
    title: "A",
    category: "Basic",
    statement: "Print 1",
    input_description: "",
    output_description: "1",
    max_score: 10.25,
    time_limit_sec: 2,
    memory_limit_mb: 256,
    semantic_threshold: 95,
    reference_language_id: 1,
    reference_solution: "print(1)",
    languages: [1],
    library_constraint_mode: "UNRESTRICTED",
    libraries: [],
    cases: [
      {
        input_data: "sample",
        expected_output: "1",
        is_public: true,
        score_weight: 5,
      },
      {
        input_data: "secret",
        expected_output: "1",
        is_public: false,
        score_weight: 5,
      },
    ],
  });

  assert.equal(board.problems[0].max_score, 10.25);
  const generatedCode = board.problems[0].problem_code;
  assert.match(generatedCode, /^P-[0-9A-F]{12}$/);

  // แก้ไขโจทย์ต้องคง problem_code เดิมไว้เสมอ
  await save(
    "problem",
    { ...board.problems[0], problem_code: "OVERRIDE", title: "Edited" },
    board.problems[0].problem_id,
  );
  assert.equal(board.problems[0].problem_code, generatedCode);

  // สร้างและลบโจทย์ที่ยังไม่ได้ผูกกับรอบสอบ
  await save("problem", { ...board.problems[0], title: "Temp Problem" });
  const tempProblemId = board.problems[1].problem_id;
  await save("delete", undefined, tempProblemId);
  assert.equal(board.problems.length, 1);

  assert.deepEqual(["java17", "python3", "c11", "cpp17"].map(languageName), [
    "Java",
    "Python",
    "C",
    "C++",
  ]);
  assert.deepEqual(["Java 17", "Python 3", "C11", "C++17"].map(languageName), [
    "Java",
    "Python",
    "C",
    "C++",
  ]);

  const draftExam = {
    course_id: courseId,
    title: "Midterm Test",
    description: "",
    room_code: "",
    opens_at: "2020-12-21T10:00",
    closes_at: "2034-12-21T11:00",
    is_public: false,
    is_approved: false,
    allow_review: false,
    leaderboard_enabled: true,
    status: "DRAFT",
    emails: [studentUser.email],
    items: [
      { problem_id: board.problems[0].problem_id, assigned_score: 10.25 },
    ],
  };

  // เวลาปิดต้องอยู่หลังเวลาเปิด
  const badTimeRes = await saveBoard(board.revision, {
    kind: "exam",
    data: { ...draftExam, closes_at: draftExam.opens_at },
  });
  assert.equal(badTimeRes.error, "เวลาปิดต้องอยู่หลังเวลาเปิด");

  await save("exam", draftExam);
  const examId = board.exams[0].exam_id;

  // ห้ามลบโจทย์ที่ถูกผูกอยู่ในรอบสอบ
  const deleteUsedRes = await saveBoard(board.revision, {
    kind: "delete",
    id: board.problems[0].problem_id,
  });
  assert.equal(deleteUsedRes.error, "นำโจทย์ออกจากชุดข้อสอบก่อนลบ");

  // ฉบับร่าง + ยังไม่อนุมัติ -> นิสิตต้องมองไม่เห็น
  assert.equal((await studentCourses(studentUser)).courses[0].exams.length, 0);

  // เปิดสอบแต่ยังไม่อนุมัติ (is_approved = false) -> นิสิตต้องยังมองไม่เห็น
  await save("exam", { ...draftExam, status: "OPEN", is_approved: false }, examId);
  assert.equal((await studentCourses(studentUser)).courses[0].exams.length, 0);

  // เปิดสอบ + อนุมัติแล้ว -> เห็นเฉพาะนิสิตใน Whitelist
  await save("exam", { ...draftExam, status: "OPEN", is_approved: true }, examId);
  assert.equal(
    (await studentCourses(nonWhitelistedStudent)).courses[0].exams.length,
    0,
  );
  const studentVisibleExams = (await studentCourses(studentUser)).courses[0]
    .exams;
  assert.equal(studentVisibleExams.length, 1);
  assert.equal(
    studentVisibleExams[0].dateValue,
    Date.parse("2020-12-21T03:00Z"),
  );

  // โจทย์ที่อยู่ในรอบสอบเปิดแล้วต้องถูกล็อก ห้ามแก้ไข
  const editLockedProblemRes = await saveBoard(board.revision, {
    kind: "problem",
    id: board.problems[0].problem_id,
    data: { ...board.problems[0], title: "Should Fail" },
  });
  assert.equal(editLockedProblemRes.error, "โจทย์นี้อยู่ในรอบที่ล็อกแล้ว");

  // ตรวจ Optimistic Locking (stale revision)
  const staleRes = await saveBoard("stale-revision-hash", {
    kind: "course",
    data: { course_code: "CPE999", course_name: "New", semester: "1/2569" },
  });
  assert.equal(staleRes.error, "ข้อมูลเปลี่ยนแล้ว กรุณาโหลดหน้าใหม่ก่อนบันทึก");
  console.log("Journey 3: problem bank, exam approval, locks & concurrency OK");

  // =========================================================================
  // Journey 4: นิสิตเข้าสอบ, ซ่อน Hidden Test Cases / เฉลย, และจัดการ Roster
  // =========================================================================
  const sectionId = (await studentCourses(studentUser)).courses[0].sectionId;
  assert.equal(board.members.length, 2);
  assert.equal(await accessExam(nonWhitelistedStudent, sectionId, examId), null);

  const loadedExam = await accessExam(studentUser, sectionId, examId);
  assert(loadedExam);

  const safePaper = publicPaper(loadedExam.paper);
  assert.equal(safePaper.questions[0].languages[0].label, "Python");
  assert.equal(safePaper.questions[0].examples.length, 1); // เห็นเฉพาะ Public case
  assert(!JSON.stringify(safePaper).includes("secret"));
  assert(!JSON.stringify(safePaper).includes("print(1)"));

  const sampleAnswer = {
    problem: safePaper.questions[0].id,
    language: "python3",
    review: true,
    sourceCode: "print(1)\n",
  };
  assert.equal(
    await accessExam(studentUser, sectionId, examId, {
      ...sampleAnswer,
      language: "cpp17",
    }),
    null,
  );

  const attemptSession = await accessExam(
    studentUser,
    sectionId,
    examId,
    sampleAnswer,
  );
  assert(attemptSession.submission);
  await finishExam(attemptSession, {
    status: "AC",
    passed_cases: 2,
    runtime_ms: 3,
    final_score: 10.25,
    logic_similarity: 100,
    semantic_similarity: 100,
    library_compliant: true,
    error_message: null,
    results: [
      { order_no: 1, is_passed: true, actual_output: "1", runtime_ms: 2 },
      { order_no: 2, is_passed: true, actual_output: "1", runtime_ms: 3 },
    ],
  });

  board = await instructorBoard();
  assert.equal(board.attempts[0].final_score, 10.25);
  assert.equal(board.attempts[0].source_code, sampleAnswer.sourceCode);

  // นำนิสิตออกจากวิชา -> หมดสิทธิ์สอบทันที; เพิ่มกลับ -> เข้าสอบได้อีกครั้ง
  async function toggleMember(remove) {
    const res = await saveBoard(board.revision, {
      kind: "member",
      course_id: courseId,
      email: studentUser.email,
      remove,
    });
    assert(!res.error, res.error);
    board = res.board;
  }

  await toggleMember(true);
  assert.equal(await accessExam(studentUser, sectionId, examId), null);
  await toggleMember(false);
  assert(await accessExam(studentUser, sectionId, examId));
  console.log("Journey 4: exam access, hidden case isolation & roster OK");

  // =========================================================================
  // Journey 5: POST /api/exam/run (รันตัวอย่าง, ส่งผ่าน, ไม่ผ่าน, LLM ขัดแย้ง, Docker ล่ม)
  // =========================================================================
  process.env.LLM_MODEL = "test";
  process.env.LLM_API_KEY = "test";
  process.env.LLM_BASE_URL = "http://localhost";

  function sendRunRequest(overrides = {}) {
    return examRunPost(
      new Request("http://localhost/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: sectionId,
          exam: examId,
          ...sampleAnswer,
          exampleIndex: 0,
          ...overrides,
        }),
      }),
    );
  }

  // Validation & authorization
  currentSessionUser = studentUser;
  assert.equal(
    (
      await sendRunRequest({
        section: undefined,
        exam: undefined,
        problem: undefined,
      })
    ).status,
    400,
  );
  assert.equal((await sendRunRequest({ sourceCode: "   " })).status, 400);
  assert.equal((await sendRunRequest({ sourceCode: "a\0b" })).status, 400);
  assert.equal((await sendRunRequest({ language: "java21" })).status, 403);

  // Dry run (รันตัวอย่าง public)
  mockDockerBehavior = { exitCode: 0, stdout: "1", delayMs: 0 };
  const dryRunOk = await sendRunRequest({ review: false, exampleIndex: 0 });
  assert.equal(dryRunOk.status, 200);
  assert.equal((await dryRunOk.json()).status, "success");
  assert.equal(
    (await sendRunRequest({ review: false, exampleIndex: 9 })).status,
    400,
  );

  // ส่งคำตอบผ่าน (AC)
  const submitAc = await sendRunRequest({ review: true });
  assert.equal(submitAc.status, 200);
  const submitAcData = await submitAc.json();
  assert.equal(submitAcData.score, 10.25);
  assert.equal(submitAcData.locked, true);

  // ส่งคำตอบผิดกฎ Library (WA, score = 0)
  mockLlmResponse = () =>
    Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              logic_similarity: 100,
              output_similarity: 100,
              case_percentages: [100, 100],
              confident: true,
              library_compliant: false,
            }),
          },
        },
      ],
    });
  const submitLibFail = await sendRunRequest({ review: true });
  const submitLibFailData = await submitLibFail.json();
  assert.equal(submitLibFailData.score, 0);
  assert.equal(submitLibFailData.locked, false);

  // LLM ส่งผลขัดแย้งกับ Docker -> ปฏิเสธคะแนนและเก็บเป็น PENDING
  mockDockerBehavior = { exitCode: 0, stdout: "WRONG", delayMs: 0 };
  mockLlmResponse = () =>
    Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              logic_similarity: 100,
              output_similarity: 100,
              case_percentages: [100, 100],
              confident: true,
              library_compliant: true,
            }),
          },
        },
      ],
    });
  const submitContradiction = await sendRunRequest({ review: true });
  assert.equal((await submitContradiction.json()).pending, true);

  // Docker offline (exitCode 125) -> pending: true
  mockDockerBehavior = { exitCode: 125, stdout: "", delayMs: 0 };
  const submitDockerDown = await sendRunRequest({ review: true });
  assert.equal((await submitDockerDown.json()).pending, true);

  // ตรวจสอบรายงานฝั่งอาจารย์และปิดรอบสอบ
  currentSessionUser = teacherUser;
  board = await instructorBoard();
  assert.equal(board.attempts.length, 5);
  assert.equal(board.attempts[0].status, "PENDING"); // Docker offline
  assert.equal(board.attempts[1].status, "PENDING"); // LLM contradiction
  assert.equal(board.attempts[2].status, "WA"); // Library violation
  assert.equal(board.attempts[3].status, "AC"); // Passed

  // ปิดรอบสอบแล้วนิสิตเข้าสอบไม่ได้
  await save(
    "exam",
    { ...draftExam, status: "CLOSED", is_approved: true },
    examId,
  );
  assert.equal(await accessExam(studentUser, sectionId, examId), null);

  // นิสิตไม่สามารถเปิด instructorBoard ได้
  currentSessionUser = studentUser;
  await assert.rejects(() => instructorBoard(), /บัญชีอาจารย์/);

  console.log("Journey 5: dry run, AC/WA/LLM-guard/Docker-down & closed exam OK");
  console.log("ALL USER JOURNEYS PASSED!");
}

runAllJourneys().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
