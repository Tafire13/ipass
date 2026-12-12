import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth";

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024;
const MAX_STDIN_BYTES = 32 * 1024;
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
  language?: unknown;
  sourceCode?: unknown;
  stdin?: unknown;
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
  sourceDirectory: string,
  command: string,
  stdin: string,
): Promise<RunResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const args = [
      "run", "--rm", "--interactive", "--name", containerName,
      "--network=none",
      "--read-only",
      "--tmpfs", "/tmp:rw,nosuid,size=128m",
      "--mount", `type=bind,source=${sourceDirectory},target=/workspace,readonly`,
      "--workdir=/workspace",
      "--user=10001:10001",
      "--memory=512m",
      "--pids-limit=64",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges:true",
      "--env=HOME=/tmp",
      "--env=TMPDIR=/tmp",
      "--env=PYTHONDONTWRITEBYTECODE=1",
      RUNNER_IMAGE,
      "sh", "-c", command,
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
      } else if (exitCode === 0) {
        finish({ status: "success", stdout, stderr, exitCode, durationMs: 0 });
      } else {
        finish({ status: "execution_error", stdout, stderr, exitCode, durationMs: 0 });
      }
    });

    child.stdin.on("error", () => undefined);
    child.stdin.end(stdin);
  });
}

export async function POST(request: Request) {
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
    rawBody = await request.text();
  } catch {
    return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "request_too_large" }, { status: 413 });
  }

  let body: RunRequest;
  try {
    body = JSON.parse(rawBody) as RunRequest;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!isRecord(body) || !isLanguageId(body.language) || typeof body.sourceCode !== "string" || typeof body.stdin !== "string") {
    return NextResponse.json({ error: "invalid_run_request" }, { status: 400 });
  }

  if (Buffer.byteLength(body.sourceCode, "utf8") > MAX_SOURCE_BYTES || Buffer.byteLength(body.stdin, "utf8") > MAX_STDIN_BYTES) {
    return NextResponse.json({ error: "source_or_input_too_large" }, { status: 413 });
  }

  const language = LANGUAGES[body.language];
  const containerName = `ipass-run-${randomUUID()}`;
  let sourceDirectory: string | undefined;

  try {
    sourceDirectory = await mkdtemp(path.join(tmpdir(), "ipass-run-"));
    await writeFile(path.join(sourceDirectory, language.filename), body.sourceCode, { encoding: "utf8", mode: 0o600 });
    const result = await runContainer(containerName, sourceDirectory, language.command, body.stdin);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[exam-runner] failed to start container", error);
    return NextResponse.json(
      { status: "runner_error", stdout: "", stderr: "", exitCode: null, durationMs: 0, error: "เริ่ม Docker runner ไม่สำเร็จ ตรวจสอบ image ipass-runner:local" },
      { status: 503 },
    );
  } finally {
    if (sourceDirectory) {
      await rm(sourceDirectory, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}
