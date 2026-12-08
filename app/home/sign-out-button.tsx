"use client";

import { signOut } from "next-auth/react";

export default function SignOutButton() {
  return (
    <button
      type="button"
      className="exam-signout"
      onClick={() => signOut({ callbackUrl: "/login" })}
      title="ออกจากระบบ"
      aria-label="ออกจากระบบ"
    >
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M8 3.5H5.5A1.5 1.5 0 0 0 4 5v10a1.5 1.5 0 0 0 1.5 1.5H8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M12 6.5 15.5 10 12 13.5M8.5 10h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
