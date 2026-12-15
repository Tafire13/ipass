import { redirect } from "next/navigation";
import ClassroomFrame from "./classroom-frame";
import CourseList from "./course-list";
import { getCoursesForStudent } from "./course-data";
import { getDemoEnrolledSectionIds } from "./demo-enrollment";
import { requireUser } from "./require-user";

export const instant = false;

export default async function HomePage() {
  const user = await requireUser();
  if (user.role === "INSTRUCTOR") redirect("/dashboard");
  const joinedSectionIds = await getDemoEnrolledSectionIds();
  const courses = getCoursesForStudent(joinedSectionIds);

  return (
    <ClassroomFrame user={user}>
      <CourseList initialCourses={courses} />
    </ClassroomFrame>
  );
}
