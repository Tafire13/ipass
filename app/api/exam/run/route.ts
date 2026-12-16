import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth";
import { reviewCode } from "./review";
import { accessExam, finishExam } from "../../../../lib/live-exam";
import { MAX_MEMORY_MB } from "../../../../lib/runner-limits";
import type { Student } from "../../../../lib/student-courses";
import { z } from "zod";

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const DEVELOPMENT_TIMEOUT_MS = 12_000;
const RUNNER_IMAGE = "ipass-runner:local";

type LanguageId = "python3" | "c17" | "cpp17" | "java21";
type RunnerStatus =
  "success" | "execution_error" | "timeout" | "output_limit" | "runner_error";

type LanguageConfig = {
  filename: string;
  command: string;
};

const LANGUAGES: Record<LanguageId, LanguageConfig> = {
  python3: { filename: "main.py", command: "python3 -B main.py" },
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

type RunResult = {
  status: RunnerStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

function forceRemoveContainer(containerName: string) {
  const cleanup = spawn("docker", ["rm", "--force", containerName], {
    windowsHide: true,
  });
  cleanup.stdout.resume();
  cleanup.stderr.resume();
  cleanup.on("error", () => undefined);
}

function runContainer(
  containerName: string,
  source: Buffer,
  language: LanguageConfig,
  stdin: string,
  timeoutMs = DEVELOPMENT_TIMEOUT_MS,
  memory = MAX_MEMORY_MB,
): Promise<RunResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const args = [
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
      "--memory=" + memory + "m",
      "--pids-limit=64",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--env=HOME=/tmp",
      "--env=TMPDIR=/tmp",
      "--env=PYTHONDONTWRITEBYTECODE=1",
      RUNNER_IMAGE,
      // Read exactly the UTF-8 source bytes. The remaining stdin belongs to the program.
      "sh",
      "-c",
      'head -c "$1" > "$2" || exit 125; exec sh -c "$3"',
      "ipass",
      String(source.length),
      language.filename,
      language.command,
    ];

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn("docker", args, {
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
    let outputBytes = 0;
    let timedOut = false;
    let outputLimitReached = false;
    let settled = false;

    const finish = (result: RunResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve({ ...result, durationMs: Date.now() - startedAt });
    };

    const stopForOutputLimit = () => {
      if (outputLimitReached) return;
      outputLimitReached = true;
      child.kill();
      forceRemoveContainer(containerName);
    };

    const timeout = setTimeout(() => {
      timedOut = true;
      child.kill();
      forceRemoveContainer(containerName);
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      outputBytes += chunk.length;
      if (outputBytes > MAX_OUTPUT_BYTES) {
        stopForOutputLimit();
        return;
      }
      stdout += chunk.toString("utf8");
    });

    child.stderr.on("data", (chunk: Buffer) => {
      outputBytes += chunk.length;
      if (outputBytes > MAX_OUTPUT_BYTES) {
        stopForOutputLimit();
        return;
      }
      stderr += chunk.toString("utf8");
    });

    child.on("error", () => {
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

    child.on("close", (exitCode) => {
      if (timedOut) {
        finish({
          status: "timeout",
          stdout,
          stderr,
          exitCode,
          durationMs: 0,
          error: "หมดเวลารันโปรแกรม",
        });
      } else if (outputLimitReached) {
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
        finish({ status: "success", stdout, stderr, exitCode, durationMs: 0 });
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

    child.stdin.on("error", () => undefined);
    child.stdin.write(source);
    child.stdin.end(stdin, "utf8");
  });
}

export async function POST(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
    "application/json"
  ) {
    return NextResponse.json({ error: "json_required" }, { status: 415 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "request_too_large" }, { status: 413 });
  }

  let rawBody: string;
  try {
    const reader = request.body?.getReader();
    if (!reader)
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return NextResponse.json(
          { error: "request_too_large" },
          { status: 413 },
        );
      }
      chunks.push(value);
    }
    rawBody = new TextDecoder("utf-8", { fatal: true }).decode(
      Buffer.concat(chunks),
    );
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (body && typeof body === "object" && "section" in body) {
    const parsed = liveRequest.safeParse(body);
    if (
      !parsed.success ||
      Buffer.byteLength(parsed.data.sourceCode) > MAX_SOURCE_BYTES
    )
      return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { id, email, role, name } = session.user;
    if (!email || !id || role !== "STUDENT")
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    return liveRun({ id, email, role, name: name ?? undefined }, parsed.data);
  }
  return NextResponse.json({ error: "exam_required" }, { status: 400 });
}
const liveRequest = z
  .object({
    section: z.string().max(90),
    exam: z.number().int().positive(),
    problem: z.number().int().positive(),
    language: z.enum(["python3", "cpp17", "c17", "java21"]),
    exampleIndex: z.number().int().nonnegative(),
    review: z.boolean(),
    sourceCode: z.string().refine((x) => !!x.trim() && !x.includes("\0")),
  })
  .strict();

async function liveRun(student: Student, a: z.infer<typeof liveRequest>) {
  const session = await accessExam(student, a.section, a.exam, a);
  if (!session?.selected)
    return NextResponse.json({ error: "exam_unavailable" }, { status: 403 });
  const { q } = session.selected;
  const lang = { ...LANGUAGES[a.language] };
  if (a.language === "c17")
    lang.command = lang.command.replace("-std=c17", "-std=c11");
  if (a.language === "java21")
    lang.command = lang.command.replace("javac ", "javac --release 17 ");
  const source = Buffer.from(a.sourceCode);
  const run = (input: string) =>
    runContainer(
      "ipass-run-" + randomUUID(),
      source,
      lang,
      input,
      q.time_limit_sec * 1000,
      Math.min(MAX_MEMORY_MB, q.memory_limit_mb),
    );
  if (!a.review) {
    const example = q.cases.filter((c) => c.is_public)[a.exampleIndex];
    if (!example)
      return NextResponse.json({ error: "missing_example" }, { status: 400 });
    return NextResponse.json(await run(example.input_data));
  }
  const pending = () => NextResponse.json({ pending: true });
  try {
    const results: RunResult[] = [];
    for (const c of q.cases) {
      const result = await run(c.input_data);
      if (result.status === "runner_error") return pending();
      results.push(result);
    }
    const cases = q.cases.map((c, i) => ({
      input: c.input_data,
      expected: c.expected_output,
      actual: results[i].stdout,
      status: results[i].status,
      exact:
        results[i].status === "success" &&
        results[i].stdout === c.expected_output,
    }));
    const grade = await reviewCode({
      language: session.selected.l.language_code ?? a.language,
      sourceCode: a.sourceCode,
      cases,
      task: {
        statement: q.statement,
        input: q.input_description,
        output: q.output_description,
        policy: q.library_constraint_mode,
        libraries: q.libraries,
      },
    });
    const scored = "percent" in grade && typeof grade.percent === "number";
    const pass =
      scored &&
      grade.compliant &&
      grade.percent >= Math.max(95, q.semantic_threshold) &&
      cases.every((c) => c.status === "success");
    const status = results.some((r) => r.status === "timeout")
      ? "TLE"
      : results.some((r) => r.status !== "success")
        ? "RE"
        : pass
          ? "AC"
          : "WA";
    await finishExam(
      { ...session, selected: session.selected },
      {
        status: scored ? status : "PENDING",
        passed_cases: cases.filter((c) => c.exact).length,
        runtime_ms: Math.max(...results.map((r) => r.durationMs)),
        error_message: scored ? null : "รอผลประเมินจาก LLM",
        logic_similarity: scored ? grade.logic : null,
        semantic_similarity: scored ? grade.output : null,
        library_compliant: scored ? grade.compliant : null,
        final_score: scored ? (pass ? q.points : 0) : null,
        results: cases.map((c, i) => ({
          order_no: i + 1,
          is_passed: c.exact,
          actual_output: c.actual.replaceAll("\0", "�"),
          runtime_ms: results[i].durationMs,
        })),
      },
    );
    return scored
      ? NextResponse.json({
          percent: grade.percent,
          locked: pass,
          score: pass ? q.points : 0,
        })
      : pending();
  } catch {
    return pending();
  }
}
