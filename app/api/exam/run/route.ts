import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "../../../../auth";
import { reviewCode } from "./review";
import { accessExam, finishExam } from "../../../../lib/live-exam";
import { MAX_MEMORY_MB } from "../../../../lib/runner-limits";
import type { Student } from "../../../../lib/student-courses";

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 12_000;
const RUNNER_IMAGE = "ipass-runner:local";

type LanguageId = "python3" | "c17" | "cpp17" | "java21";

type RunnerStatus =
  | "success"
  | "execution_error"
  | "timeout"
  | "output_limit"
  | "runner_error";

type LanguageConfig = {
  filename: string;
  command: string;
};

type RunResult = {
  status: RunnerStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

const LANGUAGE_CONFIGS: Record<LanguageId, LanguageConfig> = {
  python3: {
    filename: "main.py",
    command: "python3 -B main.py",
  },
  c17: {
    filename: "main.c",
    command:
      "gcc -std=c17 -O2 -pipe main.c -o /tmp/ipass-main && /tmp/ipass-main",
  },
  cpp17: {
    filename: "main.cpp",
    command:
      "g++ -std=c++17 -O2 -pipe main.cpp -o /tmp/ipass-main && /tmp/ipass-main",
  },
  java21: {
    filename: "Main.java",
    command:
      "javac -encoding UTF-8 -d /tmp Main.java && java -Duser.home=/tmp -cp /tmp Main",
  },
};

const liveExamRequestSchema = z
  .object({
    section: z.string().max(90),
    exam: z.number().int().positive(),
    problem: z.number().int().positive(),
    language: z.enum(["python3", "cpp17", "c17", "java21"]),
    exampleIndex: z.number().int().nonnegative(),
    review: z.boolean(),
    sourceCode: z
      .string()
      .refine((text) => text.trim().length > 0 && !text.includes("\0")),
  })
  .strict();

type LiveExamRequest = z.infer<typeof liveExamRequestSchema>;

/**
 * ปรับคำสั่งคอมไพล์ให้ตรงกับมาตรฐานภาษาในฐานข้อมูล (C11 และ Java 17)
 */
function resolveRunnerLanguageConfig(languageId: LanguageId): LanguageConfig {
  const baseConfig = LANGUAGE_CONFIGS[languageId];

  if (languageId === "c17") {
    return {
      ...baseConfig,
      command: baseConfig.command.replace("-std=c17", "-std=c11"),
    };
  }

  if (languageId === "java21") {
    return {
      ...baseConfig,
      command: baseConfig.command.replace("javac ", "javac --release 17 "),
    };
  }

  return baseConfig;
}

function forceRemoveContainer(containerName: string) {
  const cleanup = spawn("docker", ["rm", "--force", containerName], {
    windowsHide: true,
  });
  cleanup.stdout.resume();
  cleanup.stderr.resume();
  cleanup.on("error", () => undefined);
}

/**
 * รันโค้ดของนิสิตภายใน Docker Container แบบแยกส่วน (ปิดเน็ตเวิร์ก, read-only, จำกัด RAM/เวลา)
 * ส่งซอร์สโค้ดและ stdin ผ่านท่อ stdin โดยตรงโดยไม่ mount โฟลเดอร์จากเครื่องโฮสต์
 */
function runContainer(
  containerName: string,
  sourceBuffer: Buffer,
  language: LanguageConfig,
  stdinText: string,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  memoryLimitMb = MAX_MEMORY_MB,
): Promise<RunResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const dockerArgs = [
      "run",
      "--rm",
      "--interactive",
      "--name",
      containerName,
      "--network=none",
      "--read-only",
      "--tmpfs",
      "/tmp:rw,exec,nosuid,nodev,size=128m,mode=1777",
      "--workdir=/tmp",
      "--user=10001:10001",
      `--memory=${memoryLimitMb}m`,
      "--pids-limit=64",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--env=HOME=/tmp",
      "--env=TMPDIR=/tmp",
      "--env=PYTHONDONTWRITEBYTECODE=1",
      RUNNER_IMAGE,
      // อ่านไบต์ของซอร์สโค้ดตามจำนวนที่ระบุลงไฟล์ แล้วปล่อยข้อมูลที่เหลือเป็น stdin ของโปรแกรม
      "sh",
      "-c",
      'head -c "$1" > "$2" || exit 125; exec sh -c "$3"',
      "ipass",
      String(sourceBuffer.length),
      language.filename,
      language.command,
    ];

    let childProcess: ChildProcessWithoutNullStreams;
    try {
      childProcess = spawn("docker", dockerArgs, {
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      }) as ChildProcessWithoutNullStreams;
    } catch {
      resolve({
        status: "runner_error",
        stdout: "",
        stderr: "",
        exitCode: null,
        durationMs: Date.now() - startedAt,
        error: "เปิด Docker runner ไม่ได้",
      });
      return;
    }

    let stdout = "";
    let stderr = "";
    let totalOutputBytes = 0;
    let isTimedOut = false;
    let isOutputLimitReached = false;
    let isSettled = false;

    function finish(result: RunResult) {
      if (isSettled) {
        return;
      }
      isSettled = true;
      clearTimeout(timeoutHandle);
      resolve({ ...result, durationMs: Date.now() - startedAt });
    }

    function stopForOutputLimit() {
      if (isOutputLimitReached) {
        return;
      }
      isOutputLimitReached = true;
      childProcess.kill();
      forceRemoveContainer(containerName);
    }

    const timeoutHandle = setTimeout(() => {
      isTimedOut = true;
      childProcess.kill();
      forceRemoveContainer(containerName);
    }, timeoutMs);

    childProcess.stdout.on("data", (chunk: Buffer) => {
      totalOutputBytes += chunk.length;
      if (totalOutputBytes > MAX_OUTPUT_BYTES) {
        stopForOutputLimit();
        return;
      }
      stdout += chunk.toString("utf8");
    });

    childProcess.stderr.on("data", (chunk: Buffer) => {
      totalOutputBytes += chunk.length;
      if (totalOutputBytes > MAX_OUTPUT_BYTES) {
        stopForOutputLimit();
        return;
      }
      stderr += chunk.toString("utf8");
    });

    childProcess.on("error", () => {
      finish({
        status: "runner_error",
        stdout,
        stderr,
        exitCode: null,
        durationMs: 0,
        error:
          "เรียก Docker ไม่สำเร็จ ตรวจว่า Docker Desktop กำลังทำงานและสร้าง image แล้ว",
      });
    });

    childProcess.on("close", (exitCode) => {
      if (isTimedOut) {
        finish({
          status: "timeout",
          stdout,
          stderr,
          exitCode,
          durationMs: 0,
          error: "หมดเวลารันโปรแกรม",
        });
      } else if (isOutputLimitReached) {
        finish({
          status: "output_limit",
          stdout,
          stderr,
          exitCode,
          durationMs: 0,
          error: "ผลลัพธ์เกินขนาดที่กำหนดสำหรับการทดลอง",
        });
      } else if (exitCode === 125) {
        finish({
          status: "runner_error",
          stdout: "",
          stderr: "",
          exitCode,
          durationMs: 0,
          error:
            "Docker เปิด container ไม่ได้ ตรวจสอบ Docker Desktop และ image ของ runner",
        });
      } else if (exitCode === 0) {
        finish({
          status: "success",
          stdout,
          stderr,
          exitCode,
          durationMs: 0,
        });
      } else {
        finish({
          status: "execution_error",
          stdout,
          stderr,
          exitCode,
          durationMs: 0,
        });
      }
    });

    childProcess.stdin.on("error", () => undefined);
    childProcess.stdin.write(sourceBuffer);
    childProcess.stdin.end(stdinText, "utf8");
  });
}

async function readLimitedRequestBody(
  request: Request,
): Promise<{ text?: string; errorResponse?: NextResponse }> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return {
      errorResponse: NextResponse.json(
        { error: "request_too_large" },
        { status: 413 },
      ),
    };
  }

  try {
    const reader = request.body?.getReader();
    if (!reader) {
      return {
        errorResponse: NextResponse.json(
          { error: "invalid_request" },
          { status: 400 },
        ),
      };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return {
          errorResponse: NextResponse.json(
            { error: "request_too_large" },
            { status: 413 },
          ),
        };
      }
      chunks.push(value);
    }

    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks),
    );
    return { text };
  } catch {
    return {
      errorResponse: NextResponse.json(
        { error: "invalid_request" },
        { status: 400 },
      ),
    };
  }
}

function determineSubmissionStatus(
  results: RunResult[],
  isPassed: boolean,
): "TLE" | "RE" | "AC" | "WA" {
  if (results.some((item) => item.status === "timeout")) {
    return "TLE";
  }
  if (results.some((item) => item.status !== "success")) {
    return "RE";
  }
  return isPassed ? "AC" : "WA";
}

async function handleLiveExamRun(
  student: Student,
  payload: LiveExamRequest,
): Promise<NextResponse> {
  const examSession = await accessExam(
    student,
    payload.section,
    payload.exam,
    payload,
  );

  if (!examSession?.selected) {
    return NextResponse.json({ error: "exam_unavailable" }, { status: 403 });
  }

  const question = examSession.selected.q;
  const selectedLanguage = examSession.selected.l;
  const runnerLanguage = resolveRunnerLanguageConfig(payload.language);
  const sourceBuffer = Buffer.from(payload.sourceCode);
  const timeoutMs = question.time_limit_sec * 1000;
  const memoryLimitMb = Math.min(MAX_MEMORY_MB, question.memory_limit_mb);

  function executeTestCase(stdinText: string) {
    return runContainer(
      `ipass-run-${randomUUID()}`,
      sourceBuffer,
      runnerLanguage,
      stdinText,
      timeoutMs,
      memoryLimitMb,
    );
  }

  // โหมดทดสอบตัวอย่าง (Dry Run): รันเฉพาะ Public Test Case ที่นิสิตเลือก
  if (!payload.review) {
    const publicCases = question.cases.filter((testCase) => testCase.is_public);
    const selectedExample = publicCases[payload.exampleIndex];

    if (!selectedExample) {
      return NextResponse.json({ error: "missing_example" }, { status: 400 });
    }

    const runOutput = await executeTestCase(selectedExample.input_data);
    return NextResponse.json(runOutput);
  }

  // โหมดส่งคำตอบจริง: รันทุก Test Case (ทั้ง Public และ Hidden) แล้วส่งให้ LLM ประเมิน
  const pendingResponse = () => NextResponse.json({ pending: true });

  try {
    const runResults: RunResult[] = [];
    for (const testCase of question.cases) {
      const result = await executeTestCase(testCase.input_data);
      if (result.status === "runner_error") {
        return pendingResponse();
      }
      runResults.push(result);
    }

    const evaluatedCases = question.cases.map((testCase, index) => {
      const runResult = runResults[index];
      const isExactMatch =
        runResult.status === "success" &&
        runResult.stdout === testCase.expected_output;

      return {
        input: testCase.input_data,
        expected: testCase.expected_output,
        actual: runResult.stdout,
        status: runResult.status,
        exact: isExactMatch,
      };
    });

    const reviewResult = await reviewCode({
      language: selectedLanguage.language_code ?? payload.language,
      sourceCode: payload.sourceCode,
      cases: evaluatedCases,
      task: {
        statement: question.statement,
        input: question.input_description,
        output: question.output_description,
        policy: question.library_constraint_mode,
        libraries: question.libraries,
      },
    });

    const hasValidScore =
      "percent" in reviewResult && typeof reviewResult.percent === "number";

    const requiredPercent = Math.max(95, question.semantic_threshold);
    const allCasesSucceeded = evaluatedCases.every(
      (item) => item.status === "success",
    );
    const isPassed =
      hasValidScore &&
      reviewResult.compliant &&
      reviewResult.percent >= requiredPercent &&
      allCasesSucceeded;

    const finalStatus = determineSubmissionStatus(runResults, isPassed);
    const passedCaseCount = evaluatedCases.filter((item) => item.exact).length;
    const maxRuntimeMs = Math.max(...runResults.map((item) => item.durationMs));
    const awardedScore = isPassed ? question.points : 0;

    await finishExam(
      { ...examSession, selected: examSession.selected },
      {
        status: hasValidScore ? finalStatus : "PENDING",
        passed_cases: passedCaseCount,
        runtime_ms: maxRuntimeMs,
        error_message: hasValidScore ? null : "รอผลประเมินจาก LLM",
        logic_similarity: hasValidScore ? reviewResult.logic : null,
        semantic_similarity: hasValidScore ? reviewResult.output : null,
        library_compliant: hasValidScore ? reviewResult.compliant : null,
        final_score: hasValidScore ? awardedScore : null,
        results: evaluatedCases.map((item, index) => ({
          order_no: index + 1,
          is_passed: item.exact,
          actual_output: item.actual.replaceAll("\0", "\uFFFD"),
          runtime_ms: runResults[index].durationMs,
        })),
      },
    );

    if (!hasValidScore) {
      return pendingResponse();
    }

    return NextResponse.json({
      percent: reviewResult.percent,
      locked: isPassed,
      score: awardedScore,
    });
  } catch {
    return pendingResponse();
  }
}

/**
 * POST /api/exam/run
 * รับโค้ดจากนิสิตเพื่อรันตัวอย่างหรือส่งตรวจคำตอบในรอบสอบจริง
 */
export async function POST(request: Request) {
  const contentType =
    request.headers.get("content-type")?.split(";")[0].trim() ?? "";

  if (contentType !== "application/json") {
    return NextResponse.json({ error: "json_required" }, { status: 415 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const bodyResult = await readLimitedRequestBody(request);
  if (bodyResult.errorResponse || bodyResult.text === undefined) {
    return (
      bodyResult.errorResponse ??
      NextResponse.json({ error: "invalid_request" }, { status: 400 })
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(bodyResult.text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!parsedJson || typeof parsedJson !== "object" || !("section" in parsedJson)) {
    return NextResponse.json({ error: "exam_required" }, { status: 400 });
  }

  const parsedRequest = liveExamRequestSchema.safeParse(parsedJson);
  if (
    !parsedRequest.success ||
    Buffer.byteLength(parsedRequest.data.sourceCode) > MAX_SOURCE_BYTES
  ) {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  const { id, email, role, name } = session.user;
  if (!email || !id || role !== "STUDENT") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  return handleLiveExamRun(
    { id, email, role, name: name ?? undefined },
    parsedRequest.data,
  );
}
