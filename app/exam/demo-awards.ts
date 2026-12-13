import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

// The standalone exam has no Supabase exam_problem_id yet.
const directory = path.join(process.cwd(), ".ipass-local", "awards");
const round = process.env.IPASS_DEMO_ROUND?.trim() || "midterm";
const problem = "sum-two-integers";
export const fullPoints = 100;

export async function demoPassCount() {
  const files = await readdir(directory).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  let count = 0;
  for (const file of files) {
    if (!/^[a-f0-9]{64}\.json$/.test(file)) continue;
    const award = JSON.parse(await readFile(path.join(directory, file), "utf8"));
    if (award.round === round && award.problem === problem) count++;
  }
  return count;
}

export function passThreshold() {
  const value = Number(process.env.IPASS_DEMO_THRESHOLD?.trim() || "95");
  if (!Number.isFinite(value) || value <= 0 || value > 100) {
    throw new Error("Invalid IPASS_DEMO_THRESHOLD");
  }
  return value;
}

function awardPath(email: string) {
  const key = JSON.stringify([round, problem, email.toLowerCase()]);
  return path.join(directory, createHash("sha256").update(key).digest("hex") + ".json");
}

export async function awardedPercent(email: string): Promise<number | null> {
  try {
    const award = JSON.parse(await readFile(awardPath(email), "utf8"));
    if (!Number.isFinite(award.percent) || award.percent < 0 || award.percent > 100) {
      throw new Error("Invalid saved award");
    }
    return award.percent;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

// Acquire before contacting the model. Another tab or process may be grading this question.
export async function reserveReview(email: string) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const file = awardPath(email);
  const lock = file + ".pending";
  const token = randomUUID();
  try {
    await writeFile(lock, token, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    // Recover after a server crash, well beyond the model's 90-second timeout.
    const pending = await stat(lock).catch(() => null);
    if (pending && Date.now() - pending.mtimeMs > 300_000) {
      await unlink(lock).catch(() => undefined);
    }
    return null;
  }
  return {
    async award(percent: number, threshold: number) {
      const record = { round, problem, percent, threshold, points: fullPoints, awardedAt: new Date() };
      const temporary = file + "." + token;
      await writeFile(temporary, JSON.stringify(record), { flag: "wx", mode: 0o600 });
      await rename(temporary, file);
    },
    async release() {
      if (await readFile(lock, "utf8") === token) await unlink(lock);
    },
  };
}
