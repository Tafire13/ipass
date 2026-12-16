import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authOptions } from "../../auth";

export type ClassroomUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export async function requireUser(): Promise<ClassroomUser> {
  await connection();
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;

  if (!email) {
    redirect("/login");
  }

  return {
    id: session.user.id,
    name: session?.user?.name?.trim() || "ผู้ใช้ IPASS",
    email,
    role: session?.user?.role ?? "STUDENT",
  };
}
