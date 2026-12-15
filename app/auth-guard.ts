import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authOptions } from "../auth";

/**
 * Keeps an authenticated user out of /login and /register.
 *
 * Runs on the server for every request to the auth pages (they are dynamic),
 * so a signed-in user is sent to their role's landing page after a refresh or a
 * bookmarked link. The client component also re-checks the session after a
 * bfcache restore, because the browser can show the old HTML without asking
 * the server.
 */
export async function redirectSignedInUser() {
  await connection();
  const session = await getServerSession(authOptions);

  if (session?.user?.email) {
    redirect(session.user.role === "INSTRUCTOR" ? "/dashboard" : "/home");
  }
}
