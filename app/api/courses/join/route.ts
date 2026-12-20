import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "../../../../auth";
import { studentCourses } from "../../../../lib/student-courses";

const MAX_JOIN_CODE_LENGTH = 24;

/**
 * POST /api/courses/join
 * ตรวจสอบรหัสเข้าร่วมวิชาและลงทะเบียนนิสิตเข้าสู่รายวิชาในฐานข้อมูล
 */
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const user = session?.user;

  if (!user?.email || !user.id) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (user.role !== "STUDENT") {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.startsWith("application/json")) {
    return NextResponse.json({ error: "invalid_body" }, { status: 415 });
  }

  const body = (await request.json().catch(() => null)) as {
    code?: unknown;
  } | null;

  const joinCodeInput =
    typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!joinCodeInput || joinCodeInput.length > MAX_JOIN_CODE_LENGTH) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }

  try {
    const result = await studentCourses(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name ?? undefined,
      },
      joinCodeInput,
    );

    if (result.courses.length === 0) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json({
      course: result.courses[0],
      alreadyEnrolled: result.alreadyEnrolled,
    });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
