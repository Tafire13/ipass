import { cookies } from "next/headers";

// This cookie only stands in for a PostgreSQL enrollment while the classroom
// UI is being built. Production must read enrollments from the database after
// verifying the authenticated student. Never trust this cookie for real access.
export const DEMO_ENROLLMENT_COOKIE = "ipass_demo_enrolled_sections";
export const DEMO_ENROLLMENT_MAX_AGE = 60 * 60 * 24 * 7;

export function parseDemoEnrollment(value: string | undefined): string[] {
  if (!value) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .split(",")
        .map((sectionId) => sectionId.trim())
        .filter(Boolean)
        .slice(0, 50),
    ),
  );
}

export async function getDemoEnrolledSectionIds(): Promise<string[]> {
  const cookieStore = await cookies();
  return parseDemoEnrollment(cookieStore.get(DEMO_ENROLLMENT_COOKIE)?.value);
}
