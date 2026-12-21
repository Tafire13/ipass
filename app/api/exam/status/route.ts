import { NextResponse, type NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../../../auth";
import { getGradingJobForStudent } from "../../../../lib/grading-jobs";

/**
 * GET /api/exam/status?submissionId=123
 * ตรวจสอบสถานะการตรวจคำตอบในคิวเบื้องหลังเฉพาะของนิสิตเจ้าของ submission นั้น
 */
export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (!user?.email || !user.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (user.role !== "STUDENT") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const rawSubmissionId = request.nextUrl.searchParams.get("submissionId");
  const submissionId = Number(rawSubmissionId);

  if (!rawSubmissionId || !Number.isSafeInteger(submissionId) || submissionId < 1) {
    return NextResponse.json({ error: "invalid_submission_id" }, { status: 400 });
  }

  const job = getGradingJobForStudent(submissionId, user.id, user.email);
  if (!job) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  if (job.state === "done") {
    return NextResponse.json({
      state: "done",
      percent: job.percent ?? 0,
      locked: job.locked ?? false,
      score: job.score ?? 0,
      status: job.status ?? "WA",
      errorMessage: job.errorMessage,
    });
  }

  if (job.state === "pending") {
    return NextResponse.json({
      state: "pending",
      pending: true,
    });
  }

  return NextResponse.json({
    state: job.state,
    queuePosition: job.queuePosition,
  });
}
