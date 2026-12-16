// Run with node classroom.test.cjs in a separate process. All accounts and service responses are fixtures.
/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs"),
  ts = require("typescript"),
  M = require("module"),
  assert = require("node:assert/strict");
process.env.SUPABASE_URL = "https://classroom.invalid";
process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_fixture";
process.env.NODE_ENV = "development";
const board = {
  courses: [],
  members: [],
  languages: [
    {
      language_id: 1,
      language_code: "python3",
      display_name: "Python",
      version: "3.12",
    },
  ],
  problems: [],
  exams: [],
  attempts: [],
};
let version = 0;
// Test-only transport. No database credentials, local classroom files or external network.
async function rpc(url, options) {
  assert.equal(url, "https://classroom.invalid/rest/v1/rpc/ipass_classroom_v1");
  const {
    p_action: action,
    p_email: email,
    p_data: data,
    p_proof: proof,
  } = JSON.parse(options.body);
  assert.match(proof, /^[a-f0-9]{64}$/);
  const reply = () => Response.json({ board, version: String(version) });
  if (action === "board") return reply();
  if (action === "save") {
    assert.equal(data.version, String(version++));
    const c = data.change;
    switch (c.kind) {
      case "course":
        board.courses.push({ ...c.data, course_id: 1 });
        break;
      case "member":
        if (c.remove)
          board.members = board.members.filter((m) => m.email !== c.email);
        else board.members.push({ email: c.email, course_id: c.course_id });
        break;
      case "exam":
        board.exams = [{ ...c.data, exam_id: 1 }];
        break;
      case "problem":
        board.problems = [{ ...c.data, problem_id: 1 }];
        break;
      default:
        assert.fail(c.kind);
    }
    return reply();
  }
  const enrolled = board.members.some((m) => m.email === email);
  const exam = board.exams[0];
  const visible =
    exam?.is_approved && exam.status === "OPEN" && exam.emails.includes(email);
  if (action === "courses") {
    if (data.course && !enrolled)
      board.members.push({ email, course_id: data.course });
    return Response.json({
      alreadyEnrolled: enrolled,
      rows:
        enrolled || data.course
          ? [
              {
                ...board.courses[0],
                teacher: "Instructor",
                exams: visible ? [exam] : [],
              },
            ]
          : [],
    });
  }
  if (action === "exam") {
    if (
      !enrolled ||
      !visible ||
      data.exam !== exam.exam_id ||
      data.course !== 1
    )
      return Response.json(null);
    const p = board.problems[0];
    const q = {
      ...p,
      id: 1,
      points: p.max_score,
      languages: board.languages,
      cases: p.cases.map((c, i) => ({ ...c, test_case_id: i + 1 })),
    };
    let submission = 0;
    if (data.answer?.review && data.answer.language === "python3") {
      submission = board.attempts.length + 1;
      board.attempts.unshift({
        submission_id: submission,
        exam_id: 1,
        problem_id: 1,
        status: "PENDING",
        source_code: data.answer.sourceCode,
      });
    }
    return Response.json({
      paper: {
        title: exam.title,
        end: Date.parse(exam.closes_at + "+07:00"),
        questions: [q],
      },
      submission,
    });
  }
  assert.equal(action, "finish");
  assert.equal(data.out.results[0].test_case_id, 1);
  Object.assign(
    board.attempts.find((r) => r.submission_id === data.submission),
    data.out,
  );
  return Response.json(true);
}
global.fetch = rpc;
process.env.NEXTAUTH_SECRET = "integration-only";
let user = { id: "1", role: "INSTRUCTOR", email: "t@msu.ac.th" };
const orig = M._load;
M._load = function (n, ...a) {
  if (n === "server-only" || n === "../../auth") return {};
  if (n === "next-auth") return { getServerSession: async () => ({ user }) };
  return orig.call(this, n, ...a);
};
require.extensions[".ts"] = (m, f) =>
  m._compile(
    ts.transpileModule(fs.readFileSync(f, "utf8"), {
      compilerOptions: { target: 9, module: 1, esModuleInterop: true },
    }).outputText,
    f,
  );
const { instructorBoard } = require("./app/dashboard/store"),
  { saveBoard } = require("./app/dashboard/actions"),
  { studentCourses } = require("./lib/student-courses");
async function main() {
  let b = await instructorBoard();
  async function save(kind, data, id) {
    const r = await saveBoard(b.revision, { kind, data, id });
    assert(!r.error, r.error);
    b = r.board;
  }
  await save("course", {
    course_code: "cpe123",
    course_name: "Test",
    semester: "1/2569",
  });
  const cid = b.courses[0].course_id;
  assert.equal(cid, 1);
  const code = b.joinCodes[cid],
    student = { id: "2", email: "s@msu.ac.th", role: "STUDENT" },
    other = { ...student, id: "3", email: "n@msu.ac.th" };
  assert.equal((await studentCourses(student, code)).courses.length, 1);
  assert.equal((await studentCourses(student, code)).alreadyEnrolled, true);
  await studentCourses(other, code);
  b = await instructorBoard();
  console.log("course & join OK");
  await save("problem", {
    title: "A",
    category: "",
    statement: "Test",
    input_description: "",
    output_description: "",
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
        input_data: "",
        expected_output: "1",
        is_public: false,
        score_weight: 10,
      },
    ],
  });
  assert.equal(b.problems[0].max_score, 10.25);
  const generatedCode = b.problems[0].problem_code;
  assert.match(generatedCode, /^P-[0-9A-F]{12}$/);
  await save(
    "problem",
    { ...b.problems[0], problem_code: "OVERRIDE", title: "Edited" },
    b.problems[0].problem_id,
  );
  assert.equal(b.problems[0].problem_code, generatedCode);
  const { languageName } = require("./lib/language-name");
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
  const exam = {
    course_id: cid,
    title: "Test",
    description: "",
    room_code: "",
    opens_at: "2020-12-21T10:00",
    closes_at: "2034-12-21T11:00",
    is_public: false,
    is_approved: false,
    allow_review: false,
    leaderboard_enabled: true,
    status: "DRAFT",
    emails: [student.email],
    items: [{ problem_id: b.problems[0].problem_id, assigned_score: 10.25 }],
  };
  await save("exam", exam);
  assert.equal((await studentCourses(student)).courses[0].exams.length, 0);
  await save(
    "exam",
    { ...exam, status: "OPEN", is_approved: true },
    b.exams[0].exam_id,
  );
  assert.equal((await studentCourses(other)).courses[0].exams.length, 0);
  const seen = (await studentCourses(student)).courses[0].exams;
  assert.equal(seen[0].dateValue, Date.parse("2020-12-21T03:00Z"));
  assert.equal(b.exams[0].emails[0], student.email);
  console.log("problem, draft, approval, whitelist, Bangkok time OK");

  const { accessExam, publicPaper, finishExam } = require("./lib/live-exam");
  const section = (await studentCourses(student)).courses[0].sectionId;
  const teacher = user;
  const eid = b.exams[0].exam_id;
  assert.equal(b.members.length, 2);
  assert.equal(await accessExam(other, section, eid), null);
  const loaded = await accessExam(student, section, eid);
  assert(loaded);
  const safe = publicPaper(loaded.paper);
  assert.equal(safe.questions[0].languages[0].label, "Python");
  assert.equal(safe.questions[0].examples.length, 0);
  assert(!JSON.stringify(safe).includes("print(1)"));
  const req = {
    problem: safe.questions[0].id,
    language: "python3",
    review: true,
    sourceCode: "print(1)\n",
  };
  assert.equal(
    await accessExam(student, section, eid, { ...req, language: "cpp17" }),
    null,
  );
  const attempt = await accessExam(student, section, eid, req);
  assert(attempt.submission);
  await finishExam(attempt, {
    status: "AC",
    passed_cases: 1,
    runtime_ms: 3,
    final_score: 10.25,
    logic_similarity: 100,
    semantic_similarity: 100,
    library_compliant: true,
    error_message: null,
    results: [
      { order_no: 1, is_passed: true, actual_output: "1", runtime_ms: 3 },
    ],
  });
  b = await instructorBoard();
  assert.equal(b.attempts[0].final_score, 10.25);
  assert.equal(b.attempts[0].source_code, req.sourceCode);
  async function member(remove) {
    const r = await saveBoard(b.revision, {
      kind: "member",
      course_id: cid,
      email: student.email,
      remove,
    });
    assert(!r.error, r.error);
    b = r.board;
  }
  await member(true);
  assert.equal(await accessExam(student, section, eid), null);
  await member(false);
  assert(await accessExam(student, section, eid));
  console.log(
    "roster, whitelist, language, hidden cases, attempt and report OK",
  );

  const { EventEmitter } = require("node:events");
  const { PassThrough } = require("node:stream");
  let offline = false;
  const savedLoader = M._load;
  M._load = function (n, ...args) {
    if (n === "../../../../auth") return {};
    if (n === "node:child_process")
      return {
        spawn() {
          const child = new EventEmitter();
          child.stdout = new PassThrough();
          child.stderr = new PassThrough();
          child.stdin = new PassThrough();
          process.nextTick(() => {
            child.stdout.write("1");
            child.emit("close", offline ? 125 : 0);
          });
          return child;
        },
      };
    return savedLoader.call(this, n, ...args);
  };
  process.env.LLM_MODEL = "test";
  process.env.LLM_API_KEY = "test";
  process.env.LLM_BASE_URL = "http://localhost";
  global.fetch = async (url, opts) =>
    url === "http://localhost/chat/completions" ? mockGrade() : rpc(url, opts);
  const mockGrade = () =>
    Response.json({
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: JSON.stringify({
              logic_similarity: 100,
              output_similarity: 100,
              case_percentages: [100],
              confident: true,
              library_compliant: true,
            }),
          },
        },
      ],
    });
  const { POST } = require("./app/api/exam/run/route");
  const request = (body) =>
    POST(
      new Request("http://localhost/api/exam/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section,
          exam: eid,
          ...req,
          exampleIndex: 0,
          ...body,
        }),
      }),
    );
  user = student;
  assert.equal(
    (await request({ section: undefined, exam: undefined, problem: undefined }))
      .status,
    400,
  );
  assert.equal((await request({ review: false })).status, 400);
  assert.equal((await request({ language: "java21" })).status, 403);
  assert.equal((await (await request({})).json()).score, 10.25);
  offline = true;
  assert.equal((await (await request({})).json()).pending, true);
  user = teacher;
  b = await instructorBoard();
  assert.equal(b.attempts.length, 3);
  assert.equal(b.attempts[0].status, "PENDING");
  assert.equal(b.attempts[1].status, "AC");
  await save("exam", { ...exam, status: "CLOSED", is_approved: true }, eid);
  assert.equal(await accessExam(student, section, eid), null);
  console.log("POST, mocked grading + runner failure, closed exam OK");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
