import Link from "next/link";
import SignOutButton from "./sign-out-button";
import type { ClassroomUser } from "./require-user";

function getInitial(name: string) {
  return name.trim().charAt(0).toUpperCase() || "U";
}

export default function ClassroomHeader({ user }: { user: ClassroomUser }) {
  return (
    <header className="exam-topbar">
      <Link href="/home" className="brand-lockup" aria-label="IPASS หน้าหลัก">
        <span className="brand-symbol" aria-hidden="true">&lt;/&gt;</span>
        <span className="brand-copy">
          <strong>IPASS</strong>
          <small>ระบบจัดการสอบเขียนโปรแกรม</small>
        </span>
      </Link>
      <div className="exam-account">
        <span className="exam-avatar" aria-hidden="true">{getInitial(user.name)}</span>
        <span className="exam-account-copy">
          <strong title={user.name}>{user.name}</strong>
          <small title={user.email}>{user.email}</small>
        </span>
        <SignOutButton />
      </div>
    </header>
  );
}
