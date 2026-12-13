import { randomUUID } from "node:crypto";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth";
import { reviewCode } from "./review";
import { awardedPercent, passThreshold, reserveReview } from "../../../exam/demo-awards";
import { examples } from "../../../exam/examples";

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const DEVELOPMENT_TIMEOUT_MS = 12_000;
const RUNNER_IMAGE = "ipass-runner:local";

type LanguageId = "python3" | "c17" | "cpp17" | "java21";
type RunnerStatus = "success" | "execution_error" | "timeout" | "output_limit" | "runner_error";

type LanguageConfig = {
  filename: string;
  command: string;
};

const LANGUAGES: Record<LanguageId, LanguageConfig> = {
  python3: { filename: "main.py", command: "python3 -B main.py" },
  c17: { filename: "main.c", command: "gcc -std=c17 -O2 -pipe main.c -o /tmp/ipass-main && /tmp/ipass-main" },
  cpp17: { filename: "main.cpp", command: "g++ -std=c++17 -O2 -pipe main.cpp -o /tmp/ipass-main && /tmp/ipass-main" },
  java21: { filename: "Main.java", command: "javac -encoding UTF-8 -d /tmp Main.java && java -Duser.home=/tmp -cp /tmp Main" },
};

type RunRequest = {
  review?: boolean;
  language?: unknown;
  sourceCode?: unknown;
  exampleIndex?: unknown;
};

type RunResult = {
  status: RunnerStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLanguageId(value: unknown): value is LanguageId {
  return typeof value === "string" && Object.hasOwn(LANGUAGES, value);
}

function forceRemoveContainer(containerName: string) {
  const cleanup = spawn("docker", ["rm", "--force", containerName], { windowsHide: true });
  cleanup.stdout.resume();
  cleanup.stderr.resume();
  cleanup.on("error", () => undefined);
}

function runContainer(
  containerName: string,
  source: Buffer,
  language: LanguageConfig,
  stdin: string,
): Promise<RunResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const args = [
      "run", "--rm", "--interactive", "--name", containerName,
      "--network=none",
      "--read-only",
      "--tmpfs", "/tmp:rw,exec,nosuid,nodev,size=128m,mode=1777",
      "--workdir=/tmp",
      "--user=10001:10001",
      "--memory=512m",
      "--pids-limit=64",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--env=HOME=/tmp",
      "--env=TMPDIR=/tmp",
      "--env=PYTHONDONTWRITEBYTECODE=1",
      RUNNER_IMAGE,
      // Read exactly the UTF-8 source bytes. The remaining stdin belongs to the program.
      "sh", "-c", 'head -c "$1" > "$2" || exit 125; exec sh -c "$3"',
      "ipass", String(source.length), language.filename, language.command,
    ];

    let child: ChildProcessWithoutNullStreams;
    try {
      child = spawn("docker", args, { windowsHide: true, stdio: ["pipe", "pipe", "pipe"] }) as ChildProcessWithoutNullStreams;
    } catch {
      resolve({ status: "runner_error", stdout: "", stderr: "", exitCode: null, durationMs: Date.now() - startedAt, error: "เปิด Docker runner ไม่ได้" });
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
    }, DEVELOPMENT_TIMEOUT_MS);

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
      finish({ status: "runner_error", stdout, stderr, exitCode: null, durationMs: 0, error: "เรียก Docker ไม่สำเร็จ ตรวจว่า Docker Desktop กำลังทำงานและสร้าง image แล้ว" });
    });

    child.on("close", (exitCode) => {
      if (timedOut) {
        finish({ status: "timeout", stdout, stderr, exitCode, durationMs: 0, error: "หยุดการทำงานเมื่อครบเวลา 12 วินาที (ค่าทดลองในเครื่อง)" });
      } else if (outputLimitReached) {
        finish({ status: "output_limit", stdout, stderr, exitCode, durationMs: 0, error: "ผลลัพธ์เกินขนาดที่กำหนดสำหรับการทดลอง" });
      } else if (exitCode === 125) {
        finish({ status: "runner_error", stdout: "", stderr: "", exitCode, durationMs: 0, error: "Docker เปิด container ไม่ได้ ตรวจสอบ Docker Desktop และ image ของ runner" });
      } else if (exitCode === 0) {
        finish({ status: "success", stdout, stderr, exitCode, durationMs: 0 });
      } else {
        finish({ status: "execution_error", stdout, stderr, exitCode, durationMs: 0 });
      }
    });

    child.stdin.on("error", () => undefined);
    child.stdin.write(source);
    child.stdin.end(stdin, "utf8");
  });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return NextResponse.json({ error: "json_required" }, { status: 415 });
  }
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "runner_available_only_in_development" }, { status: 404 });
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
    if (!reader) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return NextResponse.json({ error: "request_too_large" }, { status: 413 });
      }
      chunks.push(value);
    }
    rawBody = new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  let body: RunRequest;
  try {
    body = JSON.parse(rawBody) as RunRequest;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!isRecord(body) || Object.keys(body).some(key => !["language", "sourceCode", "exampleIndex", "review"].includes(key))
    || !isLanguageId(body.language) || typeof body.sourceCode !== "string" || body.sourceCode.includes("\0")
    || typeof body.review !== "boolean" || typeof body.exampleIndex !== "number"
    || !Number.isInteger(body.exampleIndex) || !examples[body.exampleIndex]) {
    return NextResponse.json({ error: "invalid_run_request" }, { status: 400 });
  }

  if (Buffer.byteLength(body.sourceCode, "utf8") > MAX_SOURCE_BYTES) {
    return NextResponse.json({ error: "source_or_input_too_large" }, { status: 413 });
  }

  const { language, sourceCode, exampleIndex } = body;
  const email = session.user.email;
  if (!body.review) {
    const result = await executeCases(language, sourceCode, exampleIndex, false, request.signal);
    return Array.isArray(result) ? NextResponse.json(result[0]) : result;
  }

  const reservation = await reserveReview(email);
  if (!reservation) return NextResponse.json({ error: "review_busy" }, { status: 409 });
  try {
    const saved = await awardedPercent(email);
    if (saved !== null) return NextResponse.json({ percent: saved, locked: true });

    const threshold = passThreshold();
    const results = await executeCases(language, sourceCode, exampleIndex, true, request.signal);
    if (!Array.isArray(results)) return results;
    if (results.some(result => result.stdout.length > 2048)) {
      return NextResponse.json({ error: "review_unavailable" }, { status: 422 });
    }
    const comparisons = examples.map(({ input, output }, index) => {
      const { status, stdout } = results[index];
      return {
        input, expected: output, status,
        actual: stdout.replace(/[^0-9+\-., \t\r\n]/gu, "?"),
        exact: status === "success" && stdout === output,
      };
    });
    const review = await reviewCode({ language, sourceCode, cases: comparisons });
    if (!("percent" in review) || typeof review.percent !== "number") {
      return NextResponse.json({ error: "review_unavailable" }, { status: 502 });
    }
    const locked = review.percent >= threshold;
    if (locked) await reservation.award(review.percent, threshold);
    return NextResponse.json({ percent: review.percent, locked });
  } finally {
    await reservation.release();
  }
}

async function executeCases(
  languageId: LanguageId,
  sourceCode: string,
  exampleIndex: number,
  review: boolean,
  signal: AbortSignal,
) {
  const language = LANGUAGES[languageId];
  const selected = examples[exampleIndex];
  const cases = review ? examples : [selected];
  const results: RunResult[] = [];
  const source = Buffer.from(sourceCode, "utf8");

  try {
    for (const example of cases) {
      if (signal.aborted) return new Response(null, { status: 499 });
      const result = await runContainer(`ipass-run-${randomUUID()}`, source, language, example.input + "\n");
      if (result.status === "runner_error") return NextResponse.json(review ? { error: "runner_error" } : result, { status: 503 });
      results.push(result);
    }
  } catch (error) {
    console.error("[exam-runner] failed to start container", error);
    if (review) return NextResponse.json({ error: "runner_error" }, { status: 503 });
    return NextResponse.json(
      { status: "runner_error", stdout: "", stderr: "", exitCode: null, durationMs: 0, error: "เริ่ม Docker runner ไม่สำเร็จ ตรวจสอบ image ipass-runner:local" },
      { status: 503 },
    );
  }

  return results;
}
