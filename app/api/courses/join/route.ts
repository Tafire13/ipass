import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "../../../../auth";
import { getCourseBySectionId } from "../../../home/course-data";
import {
  DEMO_ENROLLMENT_COOKIE,
  DEMO_ENROLLMENT_MAX_AGE,
  parseDemoEnrollment,
} from "../../../home/demo-enrollment";
import { findSectionIdByJoinCode } from "../../../home/join-code-map";

type JoinBody = {
  code?: unknown;
};

// Demo-only enrollment endpoint. In production this route must:
// 1. verify the student session and role,
// 2. resolve a join code from PostgreSQL with rate limiting,
// 3. insert an enrollment in a transaction,
// 4. return only the course data the student is allowed to see.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as JoinBody | null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!code) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }

  const sectionId = findSectionIdByJoinCode(code);
  const course = sectionId ? getCourseBySectionId(sectionId) : undefined;

  if (!sectionId || !course) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const enrolledSectionIds = parseDemoEnrollment(request.cookies.get(DEMO_ENROLLMENT_COOKIE)?.value);
  const alreadyEnrolled = enrolledSectionIds.includes(sectionId);
  const response = NextResponse.json({ course, alreadyEnrolled });

  if (!alreadyEnrolled) {
    response.cookies.set(
      DEMO_ENROLLMENT_COOKIE,
      [...enrolledSectionIds, sectionId].join(","),
      {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: DEMO_ENROLLMENT_MAX_AGE,
      },
    );
  }

  return response;
}
