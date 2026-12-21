import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "../../../../auth";
import { dryRunQueue } from "../../../../lib/concurrency-queue";
import { runSingleExampleInContainer } from "../../../../lib/docker-runner";
import { enqueueGradingJob } from "../../../../lib/grading-jobs";
import { accessExam } from "../../../../lib/live-exam";
import type { Student } from "../../../../lib/student-courses";

const MAX_BODY_BYTES = 160 * 1024;
const MAX_SOURCE_BYTES = 100 * 1024;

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

  // โหมดทดสอบตัวอย่าง (Dry Run): ใช้คิวแยกต่างหากเพื่อให้ได้ผลทันที
  if (!payload.review) {
    const publicCases = question.cases.filter((testCase) => testCase.is_public);
    const selectedExample = publicCases[payload.exampleIndex];

    if (!selectedExample) {
      return NextResponse.json({ error: "missing_example" }, { status: 400 });
    }

    const runOutput = await dryRunQueue.enqueue(() =>
      runSingleExampleInContainer({
        languageId: payload.language,
        sourceCode: payload.sourceCode,
        stdinText: selectedExample.input_data,
        timeLimitSec: question.time_limit_sec,
        memoryLimitMb: question.memory_limit_mb,
      }),
    );

    return NextResponse.json(runOutput);
  }

  // โหมดส่งคำตอบจริง: นำเข้าคิวตรวจเบื้องหลังแล้วตอบกลับทันที (202 Accepted)
  const job = enqueueGradingJob({
    session: { ...examSession, selected: examSession.selected },
    examId: payload.exam,
    language: payload.language,
    sourceCode: payload.sourceCode,
  });

  return NextResponse.json(
    {
      queued: true,
      submissionId: job.submissionId,
      state: job.state,
      queuePosition: job.queuePosition,
    },
    { status: 202 },
  );
}

/**
 * POST /api/exam/run
 * - review = false: รันตัวอย่าง Public Test Case ผ่านคิว Dry Run
 * - review = true: บันทึกคำตอบและส่งเข้าคิวตรวจเบื้องหลัง (ตอบ 202 พร้อม submissionId สำหรับ poll สถานะ)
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

  if (
    !parsedJson ||
    typeof parsedJson !== "object" ||
    !("section" in parsedJson)
  ) {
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
