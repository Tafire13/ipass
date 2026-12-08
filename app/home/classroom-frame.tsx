import type { ReactNode } from "react";
import ClassroomHeader from "./classroom-header";
import type { ClassroomUser } from "./require-user";

export default function ClassroomFrame({ user, children }: { user: ClassroomUser; children: ReactNode }) {
  return (
    <main className="exam-shell">
      <div className="exam-frame">
        <ClassroomHeader user={user} />
        <section className="exam-content">{children}</section>
        <footer className="exam-footer">© 2026 IPASS · มหาวิทยาลัยมหาสารคาม</footer>
      </div>
    </main>
  );
}
