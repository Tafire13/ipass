import "server-only";

type WaitingTask = {
  run: () => void;
};

/**
 * อ่านค่าจำนวนเต็มบวกจาก Environment Variable พร้อมกำหนดขอบเขตปลอดภัย
 */
export function readConcurrencyEnv(
  envName: string,
  defaultValue: number,
  minValue = 1,
  maxValue = 64,
): number {
  const rawValue = process.env[envName]?.trim();
  if (!rawValue) {
    return defaultValue;
  }

  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < minValue || parsed > maxValue) {
    return defaultValue;
  }

  return parsed;
}

/**
 * คิวจำกัดจำนวนงานที่ทำงานพร้อมกัน (FIFO Concurrency Limiter)
 * ใช้ป้องกันไม่ให้เปิด Docker container หรือยิง LLM พร้อมกันเกินกำลังเครื่องเซิร์ฟเวอร์
 */
export class ConcurrencyQueue {
  readonly name: string;
  private readonly defaultLimit: number;
  private readonly envName?: string;
  private activeTasks = 0;
  private readonly waitingTasks: WaitingTask[] = [];

  constructor(name: string, defaultLimit: number, envName?: string) {
    this.name = name;
    this.defaultLimit = defaultLimit;
    this.envName = envName;
  }

  get maxConcurrent(): number {
    if (!this.envName) {
      return this.defaultLimit;
    }
    return readConcurrencyEnv(this.envName, this.defaultLimit);
  }

  get activeCount(): number {
    return this.activeTasks;
  }

  get waitingCount(): number {
    return this.waitingTasks.length;
  }

  /**
   * นำงานเข้าคิวและรันทันทีเมื่อมี slot ว่าง
   * คืนค่าตำแหน่งคิวเริ่มต้นผ่าน callback หากต้องการแจ้งผู้ใช้
   */
  enqueue<T>(
    task: () => Promise<T>,
    onQueued?: (position: number) => void,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const execute = () => {
        this.activeTasks += 1;
        task()
          .then(resolve, reject)
          .finally(() => {
            this.activeTasks -= 1;
            this.drainNext();
          });
      };

      if (this.activeTasks < this.maxConcurrent) {
        onQueued?.(0);
        execute();
        return;
      }

      this.waitingTasks.push({ run: execute });
      onQueued?.(this.waitingTasks.length);
    });
  }

  private drainNext() {
    while (
      this.activeTasks < this.maxConcurrent &&
      this.waitingTasks.length > 0
    ) {
      const nextTask = this.waitingTasks.shift();
      nextTask?.run();
    }
  }
}

type GlobalQueueStore = {
  __ipassDryRunQueue?: ConcurrencyQueue;
  __ipassSubmissionDockerQueue?: ConcurrencyQueue;
  __ipassLlmReviewQueue?: ConcurrencyQueue;
};

const globalStore = globalThis as unknown as GlobalQueueStore;

/** คิวสำหรับปุ่ม "รันตัวอย่าง" (แยก slot ไว้ต่างหาก เพื่อไม่ให้รอนานตอนคนอื่นกดส่งตรวจ) */
export const dryRunQueue =
  globalStore.__ipassDryRunQueue ??
  (globalStore.__ipassDryRunQueue = new ConcurrencyQueue(
    "docker-dry-run",
    2,
    "RUNNER_DRY_RUN_MAX_CONCURRENT",
  ));

/** คิวสำหรับรัน Docker Container ตอนส่งคำตอบจริง */
export const submissionDockerQueue =
  globalStore.__ipassSubmissionDockerQueue ??
  (globalStore.__ipassSubmissionDockerQueue = new ConcurrencyQueue(
    "docker-submission",
    4,
    "RUNNER_MAX_CONCURRENT",
  ));

/** คิวสำหรับยิงคำขอไปยัง LLM (เช่น Jupyter Notebook server) เพื่อไม่ให้โหลดเกินหรือ timeout */
export const llmReviewQueue =
  globalStore.__ipassLlmReviewQueue ??
  (globalStore.__ipassLlmReviewQueue = new ConcurrencyQueue(
    "llm-review",
    2,
    "LLM_MAX_CONCURRENT",
  ));
