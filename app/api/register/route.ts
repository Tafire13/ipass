import { NextResponse } from "next/server";
import { createStudentAccount, SupabaseRpcError } from "../../../lib/supabase";

type RegisterBody = {
  fullname?: unknown;
  email?: unknown;
  password?: unknown;
  studentNo?: unknown;
};

const MSU_EMAIL_PATTERN = /^[a-z0-9._%+-]+@msu\.ac\.th$/;

const DOMAIN_ERRORS: Record<string, { status: number; error: string }> = {
  invalid_email: { status: 400, error: "invalid_email" },
  weak_password: { status: 400, error: "weak_password" },
  invalid_fullname: { status: 400, error: "invalid_fullname" },
  email_exists: { status: 409, error: "email_exists" },
  student_no_exists: { status: 409, error: "student_no_exists" },
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as RegisterBody | null;

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const fullname = typeof body?.fullname === "string" ? body.fullname.trim() : "";
  const studentNo = typeof body?.studentNo === "string" ? body.studentNo.trim() : "";

  if (!MSU_EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  }

  if (!/^\d{11}$/.test(studentNo)) {
    return NextResponse.json({ error: "invalid_student_no" }, { status: 400 });
  }

  if (password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: "weak_password" }, { status: 400 });
  }

  if (!fullname) {
    return NextResponse.json({ error: "invalid_fullname" }, { status: 400 });
  }

  try {
    const user = await createStudentAccount({
      email,
      password,
      fullname,
      studentNo,
    });

    return NextResponse.json(
      {
        user: {
          id: user.user_id,
          email: user.email,
          fullname: user.fullname,
          role: user.role,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof SupabaseRpcError) {
      const mapped = DOMAIN_ERRORS[error.code];

      if (mapped) {
        return NextResponse.json({ error: mapped.error }, { status: mapped.status });
      }

      if (error.code === "supabase_not_configured") {
        return NextResponse.json({ error: "server_not_configured" }, { status: 500 });
      }
    }

    console.error("[register] account creation failed", error);
    return NextResponse.json({ error: "register_failed" }, { status: 500 });
  }
}
