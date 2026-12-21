/**
 * ชุดทดสอบ End-to-End User Journeys + Load Test จำลอง 50 คนพร้อมกัน
 * รันด้วย: node classroom.test.cjs
 * ใช้ Mock สำหรับ Supabase RPC, Batch Docker Runner และ LLM API (ไม่แตะข้อมูลจริง)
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
process.env.RUNNER_MAX_CONCURRENT = "4";
process.env.RUNNER_DRY_RUN_MAX_CONCURRENT = "2";
process.env.LLM_MAX_CONCURRENT = "2";
process.env.LLM_MAX_RETRIES = "1";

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
        problem_id: question.problem_id,
        email,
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

// =========================================================================
// Metrics & Mocks สำหรับ Docker Batch Protocol และ LLM Queue
// =========================================================================
let currentSessionUser = {
  id: "1",
  role: "INSTRUCTOR",
  email: "t@msu.ac.th",
  name: "Instructor",
};

let activeDockerContainers = 0;
let peakDockerContainers = 0;
let totalDockerContainers = 0;

let activeLlmCalls = 0;
let peakLlmCalls = 0;

let mockDockerHandler = ({ type }) => {
  if (type === "compile") {
    return { type: "compile", ok: true, stderr: "", durationMs: 2 };
  }
  return {
    type: "result",
    status: "success",
    stdout: "1",
    stderr: "",
    exitCode: 0,
    durationMs: 3,
  };
};
let mockDockerOffline = false;

let mockLlmHandler = async (reqBody) => {
  const userPayload = JSON.parse(reqBody.messages[1].content);
  const caseCount = userPayload.cases.length;
  return Response.json({
    choices: [
      {
        finish_reason: "stop",
        message: {
          content: JSON.stringify({
            logic_similarity: 100,
            output_similarity: 100,
            case_percentages: Array(caseCount).fill(100),
            confident: true,
            library_compliant: true,
          }),
        },
      },
    ],
  });
};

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
      spawn(command, args) {
        const isDocker =
          command === "docker" ||
          command.endsWith("\\docker.exe") ||
          command.endsWith("/docker");
        const child = new EventEmitter();
        child.stdout = new PassThrough();
        child.stderr = new PassThrough();
        child.stdin = new PassThrough();
        let closed = false;

        function closeChild(code) {
          if (closed) return;
          closed = true;
          if (isDocker && args[0] === "run") {
            activeDockerContainers -= 1;
          }
          child.emit("close", code);
        }

        child.kill = () => closeChild(null);

        if (isDocker && args[0] === "run") {
          activeDockerContainers += 1;
          totalDockerContainers += 1;
          if (activeDockerContainers > peakDockerContainers) {
            peakDockerContainers = activeDockerContainers;
          }

          if (mockDockerOffline) {
            setImmediate(() => closeChild(125));
            return child;
          }

          setImmediate(() => {
            if (!closed) {
              child.stdout.write(`${JSON.stringify({ type: "ready" })}\n`);
            }
          });

          let buffer = "";
          let compiledSource = "";
          child.stdin.on("data", (chunk) => {
            buffer += chunk.toString("utf8");
            let nl = buffer.indexOf("\n");
            while (nl >= 0) {
              const line = buffer.slice(0, nl).trim();
              buffer = buffer.slice(nl + 1);
              if (line) {
                const msg = JSON.parse(line);
                if (msg.type === "quit") {
                  setImmediate(() => closeChild(0));
                } else {
                  if (msg.type === "compile") {
                    compiledSource = msg.source;
                  }
                  const reply = mockDockerHandler({
                    ...msg,
                    source: compiledSource,
                  });
                  const delay = reply.delayMs ?? 0;
                  setTimeout(() => {
                    if (!closed) {
                      const { delayMs: _d, ...clean } = reply;
                      void _d;
                      child.stdout.write(`${JSON.stringify(clean)}\n`);
                      if (msg.type === "compile" && !clean.ok) {
                        closeChild(0);
                      }
                    }
                  }, delay);
                }
              }
              nl = buffer.indexOf("\n");
            }
          });
        } else {
          setImmediate(() => child.emit("close", 0));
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
    activeLlmCalls += 1;
    if (activeLlmCalls > peakLlmCalls) {
      peakLlmCalls = activeLlmCalls;
    }
    try {
      return await mockLlmHandler(JSON.parse(options.body));
    } finally {
      activeLlmCalls -= 1;
    }
  }
  return mockSupabaseRpc(url, options);
};

const { instructorBoard } = require("./app/dashboard/store");
const { saveBoard } = require("./app/dashboard/actions");
const { studentCourses } = require("./lib/student-courses");
const { languageName } = require("./lib/language-name");
const { accessExam, publicPaper, finishExam } = require("./lib/live-exam");
const { POST: examRunPost } = require("./app/api/exam/run/route");
const { GET: examStatusGet } = require("./app/api/exam/status/route");
const { POST: joinCoursePost } = require("./app/api/courses/join/route");
const { POST: registerPost } = require("./app/api/register/route");

function makeStatusRequest(submissionId) {
  const url = new URL(
    `http://localhost/api/exam/status?submissionId=${submissionId}`,
  );
  return { nextUrl: url };
}

async function pollUntilDone(submissionId, student) {
  const prevUser = currentSessionUser;
  currentSessionUser = student;
  try {
    for (let i = 0; i < 200; i++) {
      const res = await examStatusGet(makeStatusRequest(submissionId));
      assert.equal(res.status, 200);
      const data = await res.json();
      if (data.state === "done" || data.state === "pending") {
        return data;
      }
      await new Promise((r) => setTimeout(r, 15));
    }
    throw new Error(`Timed out waiting for submission ${submissionId}`);
  } finally {
    currentSessionUser = prevUser;
  }
}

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
  // Journey 2: อาจารย์สร้างรายวิชา + นิสิตเข้าร่วมด้วยรหัส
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
  const validJoinCode = board.joinCodes[courseId];

  currentSessionUser = studentUser;
  const firstJoin = await joinCoursePost(
    new Request("http://localhost/api/courses/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: validJoinCode }),
    }),
  );
  assert.equal(firstJoin.status, 200);
  assert.equal((await firstJoin.json()).alreadyEnrolled, false);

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
  // Journey 3: คลังโจทย์, รอบสอบ, อนุมัติ, Whitelist, ล็อก & Concurrency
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

  const generatedCode = board.problems[0].problem_code;
  assert.match(generatedCode, /^P-[0-9A-F]{12}$/);
  assert.deepEqual(["java17", "python3", "c11", "cpp17"].map(languageName), [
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

  await save("exam", draftExam);
  const examId = board.exams[0].exam_id;
  assert.equal((await studentCourses(studentUser)).courses[0].exams.length, 0);

  await save("exam", { ...draftExam, status: "OPEN", is_approved: true }, examId);
  assert.equal(
    (await studentCourses(nonWhitelistedStudent)).courses[0].exams.length,
    0,
  );
  assert.equal((await studentCourses(studentUser)).courses[0].exams.length, 1);
  console.log("Journey 3: problem bank, exam approval & whitelist OK");

  // =========================================================================
  // Journey 4: ซ่อน Hidden Test Cases / เฉลย & Roster
  // =========================================================================
  const sectionId = (await studentCourses(studentUser)).courses[0].sectionId;
  const loadedExam = await accessExam(studentUser, sectionId, examId);
  const safePaper = publicPaper(loadedExam.paper);
  assert.equal(safePaper.questions[0].examples.length, 1);
  assert(!JSON.stringify(safePaper).includes("secret"));
  assert(!JSON.stringify(safePaper).includes("print(1)"));

  const sampleAnswer = {
    problem: safePaper.questions[0].id,
    language: "python3",
    review: true,
    sourceCode: "print(1)\n",
  };
  const directSession = await accessExam(
    studentUser,
    sectionId,
    examId,
    sampleAnswer,
  );
  await finishExam(directSession, {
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
  console.log("Journey 4: hidden case isolation & finishExam OK");

  // =========================================================================
  // Journey 5: Async Submit (202) + Status Polling + CE + Ownership + Retry + Offline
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

  // Dry run ผ่านคิวแยก
  currentSessionUser = studentUser;
  const dryRunRes = await sendRunRequest({ review: false, exampleIndex: 0 });
  assert.equal(dryRunRes.status, 200);
  assert.equal((await dryRunRes.json()).status, "success");

  // ส่งคำตอบจริง -> 202 Accepted + LLM 503 รอบแรกแล้ว retry รอบสองสำเร็จ
  let transientFailures = 1;
  const baseLlmHandler = mockLlmHandler;
  mockLlmHandler = async (reqBody) => {
    if (transientFailures > 0) {
      transientFailures -= 1;
      return Response.json({ error: "busy" }, { status: 503 });
    }
    return baseLlmHandler(reqBody);
  };

  const submitRes = await sendRunRequest({ review: true });
  assert.equal(submitRes.status, 202);
  const submitQueued = await submitRes.json();
  assert.equal(submitQueued.queued, true);
  assert(submitQueued.submissionId > 0);

  // นิสิตคนอื่นต้องไม่สามารถแอบดูสถานะ submission ของนิสิตคนนี้ได้ (404)
  currentSessionUser = nonWhitelistedStudent;
  assert.equal(
    (await examStatusGet(makeStatusRequest(submitQueued.submissionId))).status,
    404,
  );

  // เจ้าของ poll จนเสร็จ -> AC + เต็ม 10.25
  const acResult = await pollUntilDone(submitQueued.submissionId, studentUser);
  assert.equal(acResult.state, "done");
  assert.equal(acResult.status, "AC");
  assert.equal(acResult.score, 10.25);
  mockLlmHandler = baseLlmHandler;

  // กรณี Compile Error (CE) -> ไม่เสียคิว LLM และคืน status: "CE"
  let llmCalledOnCe = false;
  mockLlmHandler = async (reqBody) => {
    llmCalledOnCe = true;
    return baseLlmHandler(reqBody);
  };
  mockDockerHandler = ({ type }) =>
    type === "compile"
      ? { type: "compile", ok: false, stderr: "SyntaxError", durationMs: 5 }
      : assert.fail("Should not execute test cases after compile error");

  currentSessionUser = studentUser;
  const ceSubmit = await (await sendRunRequest({ review: true })).json();
  const ceResult = await pollUntilDone(ceSubmit.submissionId, studentUser);
  assert.equal(ceResult.state, "done");
  assert.equal(ceResult.status, "CE");
  assert.equal(ceResult.score, 0);
  assert.equal(llmCalledOnCe, false);

  // กรณี Docker offline -> pending: true
  mockDockerOffline = true;
  const offlineSubmit = await (await sendRunRequest({ review: true })).json();
  const offlineResult = await pollUntilDone(
    offlineSubmit.submissionId,
    studentUser,
  );
  assert.equal(offlineResult.state, "pending");
  assert.equal(offlineResult.pending, true);
  mockDockerOffline = false;
  mockLlmHandler = baseLlmHandler;
  console.log("Journey 5: async 202, status polling, ownership, LLM retry, CE & offline OK");

  // =========================================================================
  // Journey 6: ส่ง 2 ข้อพร้อมกัน (ข้อ 1 เสร็จช้ากว่าข้อ 2)
  // =========================================================================
  currentSessionUser = teacherUser;
  board = await instructorBoard();

  await save("problem", {
    title: "B",
    category: "Basic",
    statement: "Print 2",
    input_description: "",
    output_description: "2",
    max_score: 25,
    time_limit_sec: 2,
    memory_limit_mb: 256,
    semantic_threshold: 95,
    reference_language_id: 1,
    reference_solution: "print(2)",
    languages: [1],
    library_constraint_mode: "UNRESTRICTED",
    libraries: [],
    cases: [
      {
        input_data: "sample2",
        expected_output: "2",
        is_public: true,
        score_weight: 25,
      },
    ],
  });

  const problemAId = board.problems[0].problem_id;
  const problemBId = board.problems[1].problem_id;

  await save("exam", {
    course_id: courseId,
    title: "Multi-Question & 50-User Exam",
    description: "",
    room_code: "",
    opens_at: "2020-12-21T10:00",
    closes_at: "2034-12-21T11:00",
    is_public: true,
    is_approved: true,
    allow_review: false,
    leaderboard_enabled: true,
    status: "OPEN",
    emails: [],
    items: [
      { problem_id: problemAId, assigned_score: 15 },
      { problem_id: problemBId, assigned_score: 25 },
    ],
  });

  const multiExamId = board.exams[1].exam_id;
  const multiPaper = publicPaper(
    (await accessExam(studentUser, sectionId, multiExamId)).paper,
  );

  mockDockerHandler = ({ type, source }) => {
    if (type === "compile") {
      return { type: "compile", ok: true, stderr: "", durationMs: 2 };
    }
    return source.includes("print(1)")
      ? {
          type: "result",
          status: "success",
          stdout: "1",
          stderr: "",
          exitCode: 0,
          durationMs: 10,
          delayMs: 40,
        }
      : {
          type: "result",
          status: "success",
          stdout: "2",
          stderr: "",
          exitCode: 0,
          durationMs: 5,
          delayMs: 5,
        };
  };

  currentSessionUser = studentUser;
  const [q1Res, q2Res] = await Promise.all([
    examRunPost(
      new Request("http://localhost/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: sectionId,
          exam: multiExamId,
          problem: multiPaper.questions[0].id,
          language: "python3",
          exampleIndex: 0,
          review: true,
          sourceCode: "print(1)\n",
        }),
      }),
    ),
    examRunPost(
      new Request("http://localhost/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: sectionId,
          exam: multiExamId,
          problem: multiPaper.questions[1].id,
          language: "python3",
          exampleIndex: 0,
          review: true,
          sourceCode: "print(2)\n",
        }),
      }),
    ),
  ]);

  const q1Queued = await q1Res.json();
  const q2Queued = await q2Res.json();
  const [q1Done, q2Done] = await Promise.all([
    pollUntilDone(q1Queued.submissionId, studentUser),
    pollUntilDone(q2Queued.submissionId, studentUser),
  ]);
  assert.equal(q1Done.score, 15);
  assert.equal(q2Done.score, 25);
  console.log("Journey 6: concurrent 2-question out-of-order submissions OK");

  // =========================================================================
  // Journey 7: Load Test จำลองนิสิต 50 คนกดส่งพร้อมกัน (2 เคสต่อคน = 100 เคส)
  // =========================================================================
  const fiftyStudents = Array.from({ length: 50 }, (_, index) => ({
    id: String(100 + index),
    role: "STUDENT",
    email: `student${index + 1}@msu.ac.th`,
    name: `Student ${index + 1}`,
  }));

  for (const s of fiftyStudents) {
    mockBoard.members.push({
      email: s.email,
      course_id: courseId,
      fullname: s.name,
      student_no: null,
    });
  }

  // รีเซ็ตตัวนับ concurrency เพื่อวัด peak จริงของรอบ 50 คน
  peakDockerContainers = 0;
  totalDockerContainers = 0;
  peakLlmCalls = 0;

  mockDockerHandler = ({ type }) =>
    type === "compile"
      ? { type: "compile", ok: true, stderr: "", durationMs: 2, delayMs: 5 }
      : {
          type: "result",
          status: "success",
          stdout: "1",
          stderr: "",
          exitCode: 0,
          durationMs: 4,
          delayMs: 5,
        };

  mockLlmHandler = async (reqBody) => {
    await new Promise((r) => setTimeout(r, 10));
    return baseLlmHandler(reqBody);
  };

  // ส่งทั้ง 50 คนเข้าคิวพร้อมกัน (แต่ละคนตอบข้อ 1 ที่มี 2 test cases)
  const queuedTickets = [];
  for (const s of fiftyStudents) {
    currentSessionUser = s;
    const res = await examRunPost(
      new Request("http://localhost/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: sectionId,
          exam: multiExamId,
          problem: multiPaper.questions[0].id,
          language: "python3",
          exampleIndex: 0,
          review: true,
          sourceCode: `print(1) # ${s.email}\n`,
        }),
      }),
    );
    assert.equal(res.status, 202);
    const ticket = await res.json();
    queuedTickets.push({ student: s, submissionId: ticket.submissionId });
  }

  // รอทั้ง 50 คนตรวจเสร็จครบทุกคน
  const fiftyResults = [];
  for (const ticket of queuedTickets) {
    const done = await pollUntilDone(ticket.submissionId, ticket.student);
    fiftyResults.push(done);
  }

  assert.equal(fiftyResults.length, 50);
  assert(
    fiftyResults.every((r) => r.state === "done" && r.status === "AC" && r.score === 15),
    "Every one of the 50 students must finish AC with 15 points",
  );
  // 50 submissions × 2 test cases ต้องเปิด Docker เพียง 50 container (ไม่ใช่ 100!)
  assert.equal(totalDockerContainers, 50);
  // Concurrency limiter ต้องคุมไม่ให้เกินขีดจำกัดใน env (Docker <= 4, LLM <= 2)
  assert(
    peakDockerContainers <= 4,
    `Peak Docker containers ${peakDockerContainers} exceeded RUNNER_MAX_CONCURRENT=4`,
  );
  assert(
    peakLlmCalls <= 2,
    `Peak LLM calls ${peakLlmCalls} exceeded LLM_MAX_CONCURRENT=2`,
  );

  console.log(
    `Journey 7: 50 concurrent students OK (containers=${totalDockerContainers}, peakDocker=${peakDockerContainers}/4, peakLLM=${peakLlmCalls}/2)`,
  );
  console.log("ALL 7 USER JOURNEYS & 50-USER LOAD TEST PASSED!");
}

runAllJourneys().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
