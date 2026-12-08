import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { authOptions } from "../auth";

export const instant = false;

export default async function RootPage() {
  await connection();
  const session = await getServerSession(authOptions);

  redirect(session?.user?.email ? "/home" : "/login");
}
