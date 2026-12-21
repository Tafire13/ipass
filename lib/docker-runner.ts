import "server-only";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { MAX_MEMORY_MB } from "./runner-limits";

export type RunnerLanguageId = "python3" | "c17" | "cpp17" | "java21";

export type RunnerStatus =
  | "success"
  | "compile_error"
  | "execution_error"
  | "timeout"
  | "output_limit"
  | "runner_error";

export type RunResult = {
  status: RunnerStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  durationMs: number;
  error?: string;
};

export type BatchRunResult = {
  compileError?: string;
  runnerError?: string;
  results: RunResult[];
};

const RUNNER_IMAGE = "ipass-runner:local";
const MAX_OUTPUT_BYTES = 1024 * 1024;
const COMPILE_TIMEOUT_SEC = 15;
const CONTAINER_OVERHEAD_MS = 15_000;

/**
 * สคริปต์ Python ขนาดเล็กที่รันภายใน Docker Container แบบโต้ตอบทีละคำสั่งผ่าน stdin/stdout:
 * 1. รับคำสั่ง compile -> เขียนซอร์สโค้ดและคอมไพล์เพียงครั้งเดียว
 * 2. รับคำสั่ง run ทีละ test case (ไม่เคยเก็บ Hidden Test Cases ทั้งชุดไว้ใน container พร้อมกัน)
 *    รันแต่ละเคสในโฟลเดอร์แยก /tmp/run_<n>, จำกัดเวลาด้วย killpg, จำกัดขนาด output และลบโฟลเดอร์ทิ้งทันที
 */
export const SANDBOX_HARNESS_SCRIPT = `
import json, os, select, shutil, signal, subprocess, sys, tempfile, time

BIN_DIR = "/tmp/bin"
SRC_DIR = "/tmp/src"
os.makedirs(BIN_DIR, exist_ok=True)
os.makedirs(SRC_DIR, exist_ok=True)

def emit(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\\n")
    sys.stdout.flush()

def run_limited(cmd, cwd, stdin_bytes, timeout_sec, max_output_bytes):
    started = time.monotonic()
    stdin_file = tempfile.TemporaryFile(dir="/tmp")
    stdin_file.write(stdin_bytes)
    stdin_file.seek(0)
    child_env = os.environ.copy()
    child_env["HOME"] = cwd
    child_env["TMPDIR"] = cwd
    try:
        proc = subprocess.Popen(
            cmd,
            cwd=cwd,
            env=child_env,
            stdin=stdin_file,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            start_new_session=True,
        )
    finally:
        stdin_file.close()

    out_chunks = []
    err_chunks = []
    total_bytes = 0
    output_exceeded = False
    timed_out = False
    deadline = started + timeout_sec
    streams = [proc.stdout, proc.stderr]

    while streams:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            timed_out = True
            break
        ready, _, _ = select.select(streams, [], [], min(remaining, 0.2))
        for stream in ready:
            chunk = os.read(stream.fileno(), 8192)
            if not chunk:
                streams.remove(stream)
                continue
            total_bytes += len(chunk)
            if total_bytes > max_output_bytes:
                output_exceeded = True
                break
            if stream is proc.stdout:
                out_chunks.append(chunk)
            else:
                err_chunks.append(chunk)
        if output_exceeded:
            break

    if timed_out or output_exceeded:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except OSError:
            pass
        try:
            proc.wait(timeout=2)
        except Exception:
            pass
    else:
        remaining = max(0.05, deadline - time.monotonic())
        try:
            proc.wait(timeout=remaining)
        except subprocess.TimeoutExpired:
            timed_out = True
            try:
                os.killpg(proc.pid, signal.SIGKILL)
            except OSError:
                pass
            try:
                proc.wait(timeout=2)
            except Exception:
                pass

    for stream in (proc.stdout, proc.stderr):
        try:
            stream.close()
        except OSError:
            pass

    duration_ms = int((time.monotonic() - started) * 1000)
    stdout_text = b"".join(out_chunks).decode("utf-8", errors="replace")
    stderr_text = b"".join(err_chunks).decode("utf-8", errors="replace")

    if timed_out:
        status = "timeout"
    elif output_exceeded:
        status = "output_limit"
    elif proc.returncode == 0:
        status = "success"
    else:
        status = "execution_error"

    return {
        "status": status,
        "stdout": stdout_text,
        "stderr": stderr_text,
        "exitCode": proc.returncode,
        "durationMs": duration_ms,
    }

run_cmd = None
case_seq = 0
emit({"type": "ready"})

for raw_line in sys.stdin:
    line = raw_line.strip()
    if not line:
        continue
    msg = json.loads(line)
    msg_type = msg.get("type")

    if msg_type == "quit":
        break

    if msg_type == "compile":
        lang = msg["language"]
        source = msg["source"]
        compile_timeout = float(msg.get("timeoutSec", 15))
        if lang == "python3":
            src_path = os.path.join(BIN_DIR, "main.py")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(source)
            res = run_limited(["python3", "-m", "py_compile", src_path], BIN_DIR, b"", compile_timeout, 262144)
            run_cmd = ["python3", "-B", src_path]
            emit({"type": "compile", "ok": res["status"] == "success", "stderr": res["stderr"], "durationMs": res["durationMs"]})
        elif lang == "c17":
            src_path = os.path.join(SRC_DIR, "main.c")
            bin_path = os.path.join(BIN_DIR, "ipass-main")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(source)
            res = run_limited(["gcc", "-std=c11", "-O2", "-pipe", src_path, "-o", bin_path], SRC_DIR, b"", compile_timeout, 262144)
            shutil.rmtree(SRC_DIR, ignore_errors=True)
            run_cmd = [bin_path]
            emit({"type": "compile", "ok": res["status"] == "success", "stderr": res["stderr"], "durationMs": res["durationMs"]})
        elif lang == "cpp17":
            src_path = os.path.join(SRC_DIR, "main.cpp")
            bin_path = os.path.join(BIN_DIR, "ipass-main")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(source)
            res = run_limited(["g++", "-std=c++17", "-O2", "-pipe", src_path, "-o", bin_path], SRC_DIR, b"", compile_timeout, 262144)
            shutil.rmtree(SRC_DIR, ignore_errors=True)
            run_cmd = [bin_path]
            emit({"type": "compile", "ok": res["status"] == "success", "stderr": res["stderr"], "durationMs": res["durationMs"]})
        elif lang == "java21":
            src_path = os.path.join(SRC_DIR, "Main.java")
            with open(src_path, "w", encoding="utf-8") as f:
                f.write(source)
            res = run_limited(["javac", "--release", "17", "-encoding", "UTF-8", "-d", BIN_DIR, src_path], SRC_DIR, b"", compile_timeout, 262144)
            shutil.rmtree(SRC_DIR, ignore_errors=True)
            run_cmd = ["java", "-cp", BIN_DIR, "Main"]
            emit({"type": "compile", "ok": res["status"] == "success", "stderr": res["stderr"], "durationMs": res["durationMs"]})
        else:
            emit({"type": "compile", "ok": False, "stderr": "Unsupported language", "durationMs": 0})
            break
        if res["status"] != "success":
            break

    elif msg_type == "run":
        case_seq += 1
        case_dir = f"/tmp/run_{case_seq}"
        os.makedirs(case_dir, exist_ok=True)
        cmd = list(run_cmd)
        if cmd and cmd[0] == "java":
            cmd = ["java", f"-Duser.home={case_dir}", "-cp", BIN_DIR, "Main"]
        res = run_limited(
            cmd,
            case_dir,
            msg.get("input", "").encode("utf-8"),
            float(msg.get("timeoutSec", 2.0)),
            int(msg.get("maxOutputBytes", 1048576)),
        )
        shutil.rmtree(case_dir, ignore_errors=True)
        res["type"] = "result"
        emit(res)
`.trim();

function resolveDockerCommand(): string {
  const configuredPath = process.env.DOCKER_BIN?.trim();
  if (configuredPath) {
    return configuredPath;
  }

  if (process.platform !== "win32") {
    return "docker";
  }

  // หาก docker.exe อยู่ใน PATH แล้วให้เรียก "docker" ตามปกติ
  const pathEntries = (process.env.PATH ?? "").split(";").filter(Boolean);
  for (const directory of pathEntries) {
    if (existsSync(/* turbopackIgnore: true */ path.join(directory, "docker.exe"))) {
      return "docker";
    }
  }

  // Fallback สำหรับ Windows กรณีเพิ่งติดตั้ง Docker Desktop โดยยังไม่รีสตาร์ท IDE/Terminal
  const localAppData = process.env.LOCALAPPDATA ?? "";
  const windowsCandidates = [
    path.join(localAppData, "Programs", "DockerDesktop", "resources", "bin", "docker.exe"),
    path.join(localAppData, "Programs", "Docker", "Docker", "resources", "bin", "docker.exe"),
    "C:\\Program Files\\Docker\\Docker\\resources\\bin\\docker.exe",
  ];

  for (const candidate of windowsCandidates) {
    if (existsSync(/* turbopackIgnore: true */ candidate)) {
      return candidate;
    }
  }

  return "docker";
}

function forceRemoveContainer(containerName: string) {
  const cleanup = spawn(
    /* turbopackIgnore: true */ resolveDockerCommand(),
    ["rm", "--force", containerName],
    {
      windowsHide: true,
    },
  );
  cleanup.stdout.resume();
  cleanup.stderr.resume();
  cleanup.on("error", () => undefined);
}

function buildContainerErrorMessage(
  status: RunnerStatus,
  defaultError?: string,
): string | undefined {
  if (status === "timeout") {
    return "หมดเวลารันโปรแกรม";
  }
  if (status === "output_limit") {
    return "ผลลัพธ์เกินขนาดที่กำหนด";
  }
  return defaultError;
}

/**
 * คอมไพล์ 1 ครั้ง และรันครบทุก Test Case ภายใน Docker Container เดียว
 * ช่วยลดจำนวนการสร้าง/ลบ container ลงได้มาก (เช่น 10 เคส เหลือ 1 container)
 */
export async function runBatchInContainer(params: {
  languageId: RunnerLanguageId;
  sourceCode: string;
  inputs: string[];
  timeLimitSec: number;
  memoryLimitMb: number;
}): Promise<BatchRunResult> {
  const { languageId, sourceCode, inputs, timeLimitSec } = params;
  const memoryLimitMb = Math.min(MAX_MEMORY_MB, params.memoryLimitMb);
  const containerName = `ipass-run-${randomUUID()}`;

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
    "python3",
    "-u",
    "-c",
    SANDBOX_HARNESS_SCRIPT,
  ];

  let childProcess: ChildProcessWithoutNullStreams;
  try {
    childProcess = spawn(
      /* turbopackIgnore: true */ resolveDockerCommand(),
      dockerArgs,
      {
        windowsHide: true,
        stdio: ["pipe", "pipe", "pipe"],
      },
    ) as ChildProcessWithoutNullStreams;
  } catch {
    return {
      runnerError: "เปิด Docker runner ไม่ได้",
      results: [],
    };
  }

  let stdoutBuffer = "";
  let containerStderr = "";
  const pendingLines: string[] = [];
  let lineResolver: ((line: string | null) => void) | null = null;
  let processClosed = false;
  let spawnErrored = false;
  let exitCode: number | null = null;
  let resolveClose: (() => void) | null = null;
  const closePromise = new Promise<void>((resolve) => {
    resolveClose = resolve;
  });

  function markProcessClosed() {
    processClosed = true;
    resolveClose?.();
    resolveNextLine(null);
  }

  function resolveNextLine(value: string | null) {
    if (lineResolver) {
      const resolver = lineResolver;
      lineResolver = null;
      resolver(value);
    }
  }

  function nextJsonLine(): Promise<Record<string, unknown> | null> {
    if (pendingLines.length > 0) {
      const line = pendingLines.shift()!;
      try {
        return Promise.resolve(JSON.parse(line) as Record<string, unknown>);
      } catch {
        return Promise.resolve(null);
      }
    }

    if (processClosed) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      lineResolver = (line) => {
        if (line === null) {
          resolve(null);
          return;
        }
        try {
          resolve(JSON.parse(line) as Record<string, unknown>);
        } catch {
          resolve(null);
        }
      };
    });
  }

  childProcess.stdout.on("data", (chunk: Buffer) => {
    stdoutBuffer += chunk.toString("utf8");
    let newlineIndex = stdoutBuffer.indexOf("\n");
    while (newlineIndex >= 0) {
      const line = stdoutBuffer.slice(0, newlineIndex).trim();
      stdoutBuffer = stdoutBuffer.slice(newlineIndex + 1);
      if (line) {
        if (lineResolver) {
          resolveNextLine(line);
        } else {
          pendingLines.push(line);
        }
      }
      newlineIndex = stdoutBuffer.indexOf("\n");
    }
  });

  childProcess.stderr.on("data", (chunk: Buffer) => {
    if (containerStderr.length < 4096) {
      containerStderr += chunk.toString("utf8");
    }
  });

  childProcess.stdin.on("error", () => undefined);

  childProcess.on("error", () => {
    spawnErrored = true;
    markProcessClosed();
  });

  childProcess.on("close", (code) => {
    exitCode = code;
    markProcessClosed();
  });

  // ตัวจับเวลาภาพรวมของ container ทั้งก้อน ป้องกัน container ค้างถาวร
  const totalWallClockMs =
    COMPILE_TIMEOUT_SEC * 1000 +
    Math.ceil(timeLimitSec * 1000) * Math.max(1, inputs.length) +
    CONTAINER_OVERHEAD_MS;

  const overallTimer = setTimeout(() => {
    childProcess.kill();
    forceRemoveContainer(containerName);
    processClosed = true;
    resolveNextLine(null);
  }, totalWallClockMs);

  function sendCommand(payload: object) {
    if (!processClosed) {
      childProcess.stdin.write(`${JSON.stringify(payload)}\n`, "utf8");
    }
  }

  try {
    // รอสัญญาณ ready จาก harness ใน container ก่อนส่งโค้ด ป้องกันการเขียน stdin ก่อน Docker attach เสร็จ
    const readyReply = await nextJsonLine();
    if (!readyReply || readyReply.type !== "ready") {
      const errorMessage = spawnErrored
        ? "เรียก Docker ไม่สำเร็จ ตรวจว่า Docker Desktop กำลังทำงานและสร้าง image แล้ว"
        : exitCode === 125
          ? "Docker เปิด container ไม่ได้ ตรวจสอบ Docker Desktop และ image ของ runner"
          : containerStderr.trim() || "Docker runner ขัดข้องระหว่างเริ่มทำงาน";
      return { runnerError: errorMessage, results: [] };
    }

    // ขั้นตอนที่ 1: คอมไพล์เพียงครั้งเดียว
    sendCommand({
      type: "compile",
      language: languageId,
      source: sourceCode,
      timeoutSec: COMPILE_TIMEOUT_SEC,
    });

    const compileReply = await nextJsonLine();
    if (!compileReply || compileReply.type !== "compile") {
      const errorMessage = spawnErrored
        ? "เรียก Docker ไม่สำเร็จ ตรวจว่า Docker Desktop กำลังทำงานและสร้าง image แล้ว"
        : exitCode === 125
          ? "Docker เปิด container ไม่ได้ ตรวจสอบ Docker Desktop และ image ของ runner"
          : containerStderr.trim() || "Docker runner ขัดข้องระหว่างเริ่มทำงาน";
      return { runnerError: errorMessage, results: [] };
    }

    if (compileReply.ok !== true) {
      const compileStderr = String(compileReply.stderr ?? "").trim();
      const durationMs = Number(compileReply.durationMs ?? 0);
      return {
        compileError: compileStderr || "คอมไพล์โปรแกรมไม่ผ่าน",
        results: inputs.map(() => ({
          status: "compile_error",
          stdout: "",
          stderr: compileStderr,
          exitCode: 1,
          durationMs,
          error: "คอมไพล์โปรแกรมไม่ผ่าน",
        })),
      };
    }

    // ขั้นตอนที่ 2: รันทีละ Test Case ใน container เดิม
    const results: RunResult[] = [];
    for (const inputText of inputs) {
      sendCommand({
        type: "run",
        input: inputText,
        timeoutSec: timeLimitSec,
        maxOutputBytes: MAX_OUTPUT_BYTES,
      });

      const caseReply = await nextJsonLine();
      if (!caseReply || caseReply.type !== "result") {
        return {
          runnerError: "Docker runner หยุดทำงานกลางคันระหว่างรันชุดทดสอบ",
          results,
        };
      }

      const status = String(caseReply.status) as RunnerStatus;
      results.push({
        status,
        stdout: String(caseReply.stdout ?? ""),
        stderr: String(caseReply.stderr ?? ""),
        exitCode:
          typeof caseReply.exitCode === "number" ? caseReply.exitCode : null,
        durationMs: Number(caseReply.durationMs ?? 0),
        error: buildContainerErrorMessage(status),
      });
    }

    // รอให้ container ปิดตัวและคืน RAM ให้เรียบร้อยก่อนปล่อย slot คิวให้คนถัดไป
    sendCommand({ type: "quit" });
    childProcess.stdin.end();
    if (!processClosed) {
      let exitTimer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        closePromise,
        new Promise<void>((resolve) => {
          exitTimer = setTimeout(resolve, 1500);
        }),
      ]);
      if (exitTimer) {
        clearTimeout(exitTimer);
      }
    }

    return { results };
  } finally {
    clearTimeout(overallTimer);
    if (!processClosed) {
      childProcess.kill();
      forceRemoveContainer(containerName);
    }
  }
}

/**
 * รันตัวอย่าง 1 เคสสำหรับปุ่ม "รันตัวอย่าง" (Dry Run)
 */
export async function runSingleExampleInContainer(params: {
  languageId: RunnerLanguageId;
  sourceCode: string;
  stdinText: string;
  timeLimitSec: number;
  memoryLimitMb: number;
}): Promise<RunResult> {
  const batch = await runBatchInContainer({
    languageId: params.languageId,
    sourceCode: params.sourceCode,
    inputs: [params.stdinText],
    timeLimitSec: params.timeLimitSec,
    memoryLimitMb: params.memoryLimitMb,
  });

  if (batch.runnerError) {
    return {
      status: "runner_error",
      stdout: "",
      stderr: "",
      exitCode: null,
      durationMs: 0,
      error: batch.runnerError,
    };
  }

  if (batch.compileError) {
    return {
      status: "execution_error",
      stdout: "",
      stderr: batch.compileError,
      exitCode: 1,
      durationMs: batch.results[0]?.durationMs ?? 0,
      error: "คอมไพล์โปรแกรมไม่ผ่าน",
    };
  }

  return (
    batch.results[0] ?? {
      status: "runner_error",
      stdout: "",
      stderr: "",
      exitCode: null,
      durationMs: 0,
      error: "ไม่ได้รับผลจาก Docker runner",
    }
  );
}
