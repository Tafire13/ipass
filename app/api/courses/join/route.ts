import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "../../../../auth";
import { studentCourses } from "../../../../lib/student-courses";

export async function POST(request: NextRequest) {
  const user = (await getServerSession(authOptions))?.user;
  if (!user?.email || !user.id)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (user.role !== "STUDENT")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return NextResponse.json({ error: "invalid_body" }, { status: 415 });
  const body = await request.json().catch(() => null);
  const code =
    typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!code || code.length > 24)
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  try {
    const { courses, alreadyEnrolled } = await studentCourses(
      { name:user.name??undefined, id: user.id, email: user.email, role: user.role },
      code,
    );
    if (!courses.length)
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ course: courses[0], alreadyEnrolled });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}
