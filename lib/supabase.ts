import "server-only";
/**
 * Minimal Supabase data-access layer used by the server only.
 *
 * The browser never talks to Supabase directly. Row Level Security is enabled
 * on every public table with no policies, so the publishable key can only call
 * the SECURITY DEFINER functions below. Password hashes stay inside Postgres.
 */

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;

export type IpassUserRecord = {
  user_id: number;
  email: string;
  fullname: string;
  student_no: string | null;
  role: string;
  status: string;
};

export class SupabaseRpcError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number) {
    super(code);
    this.name = "SupabaseRpcError";
    this.code = code;
    this.status = status;
  }
}

export async function callSupabaseRpc<T>(
  fn: string,
  args: Record<string, unknown>,
): Promise<T> {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new SupabaseRpcError("supabase_not_configured", 500);
  }

  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_KEY,
      ...(SUPABASE_KEY.startsWith("eyJ")
        ? { Authorization: `Bearer ${SUPABASE_KEY}` }
        : {}),
    },
    body: JSON.stringify(args),
    cache: "no-store",
    redirect: "error",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new SupabaseRpcError(
      payload?.message ?? `rpc_${response.status}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

/** Returns the account matching the student number or email, or null. */
export function findUserByCredentials(identifier: string, password: string) {
  return callSupabaseRpc<IpassUserRecord | null>("ipass_login", {
    p_identifier: identifier,
    p_password: password,
  });
}

/**
 * Links (or creates) the account behind a verified Google profile.
 * Only @msu.ac.th addresses are accepted, and suspended accounts throw.
 */
export function signInWithGoogle(input: {
  email: string;
  googleSub: string;
  fullname: string;
}) {
  return callSupabaseRpc<IpassUserRecord>("ipass_google_signin", {
    p_email: input.email,
    p_google_sub: input.googleSub,
    p_fullname: input.fullname,
  });
}

/** Creates a STUDENT account. Throws SupabaseRpcError with a domain code. */
export function createStudentAccount(input: {
  email: string;
  password: string;
  fullname: string;
  studentNo: string;
}) {
  return callSupabaseRpc<IpassUserRecord>("ipass_register", {
    p_email: input.email,
    p_password: input.password,
    p_fullname: input.fullname,
    p_student_no: input.studentNo,
  });
}
