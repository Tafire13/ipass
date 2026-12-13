"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

type AuthMode = "login" | "register";
type Theme = "light" | "dark";

const STUDENT_NO_PATTERN = /^\d{11}$/;

function subscribeToLocation() {
  return () => {};
}

function getUrlNotice() {
  const error = new URLSearchParams(window.location.search).get("error");
  if (error === "AccessDenied") {
    return "บัญชี Google นี้ไม่ได้รับอนุญาต กรุณาใช้บัญชี @msu.ac.th เท่านั้น";
  }
  if (error) {
    return "เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองอีกครั้งหรือตรวจสอบการตั้งค่า";
  }
  return "";
}

function getServerUrlNotice() {
  return "";
}

function registerErrorMessage(code: string | undefined) {
  switch (code) {
    case "email_exists":
      return "อีเมลนี้มีบัญชีอยู่แล้ว กรุณาเข้าสู่ระบบ";
    case "student_no_exists":
      return "รหัสนิสิตนี้ถูกใช้งานแล้ว";
    case "invalid_email":
      return "กรุณาใช้อีเมลมหาวิทยาลัยที่ลงท้ายด้วย @msu.ac.th";
    case "invalid_student_no":
      return "รหัสนิสิตต้องเป็นตัวเลข 11 หลัก";
    case "weak_password":
      return "รหัสผ่านต้องมีความยาว 8–72 ตัวอักษร";
    case "invalid_fullname":
      return "กรุณากรอกชื่อ–นามสกุล";
    case "server_not_configured":
      return "เซิร์ฟเวอร์ยังไม่ได้ตั้งค่าการเชื่อมต่อฐานข้อมูล";
    default:
      return "สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
  }
}

function Brand() {
  return (
    <span className="ipass-brand">
      <span className="ipass-brand__mark" aria-hidden="true">IP</span>
      <span className="ipass-brand__copy">
        IPASS <small>Programming Assessment</small>
      </span>
    </span>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className="ipass-google-icon">
      <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
      <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
      <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
      <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
    </svg>
  );
}

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 3l18 18M10.6 10.7a2 2 0 0 0 2.7 2.7" />
      <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c5.2 0 8.5 5 8.5 7a8.8 8.8 0 0 1-2.3 3.1M6.1 6.1C3.9 7.7 2.5 10.4 2.5 12c0 2 3.3 7 9.5 7 1 0 2-.2 2.9-.5" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

function PasswordInput({
  id,
  label,
  autoComplete,
}: {
  id: string;
  label: string;
  autoComplete: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="ipass-field">
      <label htmlFor={id}>
        {label} <span className="ipass-required" aria-hidden="true">*</span>
      </label>
      <div className="ipass-password">
        <input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder="อย่างน้อย 8 ตัวอักษร"
          minLength={8}
          required
        />
        <button
          className="ipass-password__toggle"
          type="button"
          onClick={() => setVisible(!visible)}
          aria-pressed={visible}
          aria-label={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
          title={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
        >
          <EyeIcon visible={visible} />
        </button>
      </div>
    </div>
  );
}

function Artwork() {
  return (
    <div className="ipass-art" aria-hidden="true">
      <svg className="ipass-art__left" viewBox="0 0 340 420" focusable="false">
        <path className="art-line" d="M24 78c26 0 25-34 47-34 24 0 13 42 38 42 22 0 23-27 47-27 18 0 21 18 42 18" />
        <circle className="art-dot-outline" cx="238" cy="46" r="6" />
        <rect className="art-paper" x="56" y="126" width="104" height="76" rx="2" />
        <path className="art-line" d="M78 155h60M78 175h44" />
        <rect className="art-accent" x="22" y="266" width="78" height="132" rx="3" />
        <circle className="art-dot" cx="42" cy="286" r="5" />
        <circle className="art-dot" cx="78" cy="296" r="5" />
        <circle className="art-dot" cx="58" cy="324" r="5" />
        <circle className="art-dot" cx="88" cy="350" r="5" />
        <circle className="art-dot" cx="36" cy="372" r="5" />
        <circle className="art-dot" cx="70" cy="388" r="5" />
        <rect className="art-paper" x="116" y="316" width="78" height="82" rx="2" />
        <path className="art-line" d="M141 378c19-17 31-37 34-60m0 0-11 13m11-13 5 17" />
        <path className="art-line" d="M212 327c14 0 17 18 31 18 17 0 17-28 34-28 16 0 14 23 33 23" />
        <path className="art-ground" d="M0 399h326" />
      </svg>

      <svg className="ipass-art__right" viewBox="0 0 360 430" focusable="false">
        <path className="art-line" d="M214 82c16 0 19 17 34 17 18 0 16-29 35-29 17 0 18 24 37 24" />
        <circle className="art-dot-outline" cx="330" cy="54" r="5" />
        <rect className="art-paper" x="22" y="72" width="72" height="52" rx="2" />
        <path className="art-line" d="M39 91h38M39 106h29" />
        <rect className="art-accent" x="275" y="286" width="70" height="123" rx="3" />
        <circle className="art-dot" cx="294" cy="305" r="5" />
        <circle className="art-dot" cx="329" cy="315" r="5" />
        <circle className="art-dot" cx="311" cy="342" r="5" />
        <circle className="art-dot" cx="335" cy="370" r="5" />
        <circle className="art-dot" cx="290" cy="389" r="5" />
        <rect className="art-paper" x="150" y="294" width="92" height="115" rx="2" />
        <path className="art-fill" d="M176 152c9-25 40-36 62-21 17 11 19 34 10 51-7 14-23 22-40 18-25-5-41-25-32-48Z" />
        <circle className="art-skin" cx="206" cy="151" r="24" />
        <path className="art-fill" d="M183 146c4-24 31-35 51-19 10 8 13 20 11 31-9-8-18-12-28-10-16 3-23-5-34-2Z" />
        <path className="art-fill" d="M181 183c30-15 67 2 77 36l-16 72-74-2 8-72c1-14 2-24 5-34Z" />
        <path className="art-paper" d="M169 267c21 12 51 13 79 2l16 67-45 13-19-44-6 54-45-7 20-85Z" />
        <path className="art-fill" d="m149 352 48 7-7 17-45-8Zm70-3 45-13 6 18-42 15Z" />
        <path className="art-line" d="M194 206c-7 20-15 35-28 45m68-36c-2 16-10 28-25 36" />
        <path className="art-accent" d="m132 184 50 11 25 62-51-10Z" />
        <path className="art-line" d="m132 184 50 11 25 62-51-10Zm-3 69h82" />
        <path className="art-ground" d="M4 410h350" />
      </svg>
    </div>
  );
}

export default function AuthPage({ mode }: { mode: AuthMode }) {
  const isRegister = mode === "register";
  const router = useRouter();
  const [theme, setTheme] = useState<Theme>("light");
  const [notice, setNotice] = useState("");
  const urlNotice = useSyncExternalStore(subscribeToLocation, getUrlNotice, getServerUrlNotice);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [pending, setPending] = useState(false);

  const isDark = theme === "dark";

  // A signed-in user must never sit on the auth screens. The server guard in
  // app/auth-guard.ts already redirects, but this also covers the browser's
  // back/forward cache, which can restore the old login HTML without a request.
  useEffect(() => {
    let active = true;

    async function redirectIfSignedIn() {
      try {
        const response = await fetch("/api/auth/session", { cache: "no-store" });
        if (!response.ok) {
          return;
        }

        const session = (await response.json()) as { user?: { email?: string } } | null;

        if (active && session?.user?.email) {
          router.replace("/");
        }
      } catch {
        // Ignore network errors; the server guard remains the source of truth.
      }
    }

    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) {
        void redirectIfSignedIn();
      }
    }

    void redirectIfSignedIn();
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      active = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [router]);

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    setNotice("");

    try {
      // Ask NextAuth for the Google authorize URL and navigate with
      // location.replace(), so /login is removed from the history stack and
      // the back button cannot return the user to the login form.
      const csrfResponse = await fetch("/api/auth/csrf", { cache: "no-store" });
      const { csrfToken } = (await csrfResponse.json()) as { csrfToken?: string };

      if (!csrfToken) {
        throw new Error("missing csrf token");
      }

      const signInResponse = await fetch("/api/auth/signin/google", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          csrfToken,
          callbackUrl: window.location.origin + "/",
          json: "true",
        }),
      });
      const data = (await signInResponse.json()) as { url?: string };

      if (!data.url) {
        throw new Error("missing authorize url");
      }

      window.location.replace(data.url);
    } catch {
      setGoogleLoading(false);
      setNotice("ไม่สามารถเชื่อมต่อ Google ได้ กรุณาลองใหม่อีกครั้ง");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending) {
      return;
    }

    const data = new FormData(event.currentTarget);
    const identifier = String(data.get("identifier") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const fullname = String(data.get("full-name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();

    if (!identifier) {
      setNotice(isRegister ? "กรุณากรอกรหัสนิสิต" : "กรุณากรอกรหัสนิสิตหรืออีเมลมหาวิทยาลัย");
      return;
    }

    if (isRegister) {
      if (!STUDENT_NO_PATTERN.test(identifier)) {
        setNotice("รหัสนิสิตต้องเป็นตัวเลข 11 หลัก");
        return;
      }

      if (!fullname) {
        setNotice("กรุณากรอกชื่อ–นามสกุล");
        return;
      }

      if (email !== identifier + "@msu.ac.th") {
        setNotice("กรุณาใช้อีเมลที่ตรงกับรหัสนิสิต เช่น " + identifier + "@msu.ac.th");
        return;
      }
    }

    if (password.length < 8) {
      setNotice("รหัสผ่านต้องมีความยาวอย่างน้อย 8 ตัวอักษร");
      return;
    }

    if (isRegister && data.get("password") !== data.get("confirm-password")) {
      setNotice("รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setNotice("");
    setPending(true);

    try {
      if (isRegister) {
        const response = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullname, email, password, studentNo: identifier }),
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null;
          setNotice(registerErrorMessage(payload?.error));
          return;
        }
      }

      const result = await signIn("credentials", {
        identifier,
        password,
        callbackUrl: "/",
        redirect: false,
      });

      if (!result || result.error) {
        setNotice("ข้อมูลเข้าสู่ระบบไม่ถูกต้อง หรือบัญชีถูกระงับการใช้งาน");
        return;
      }

      // Replace instead of push so the login page cannot be reached with the
      // browser back button after a successful sign-in.
      router.replace("/");
      router.refresh();
    } catch {
      setNotice("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="ipass-auth" data-theme={theme}>
      <a className="ipass-skip" href="#auth-main">
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <header className="ipass-topbar">
        <Link href="/login" className="ipass-topbar__brand" aria-label="IPASS หน้าเข้าสู่ระบบ">
          <Brand />
        </Link>
        <button
          className="ipass-theme"
          type="button"
          onClick={() => setTheme(isDark ? "light" : "dark")}
          aria-pressed={isDark}
          title={isDark ? "เปลี่ยนเป็นโหมดสว่าง" : "เปลี่ยนเป็นโหมดมืด"}
        >
          <span className="ipass-theme__symbol" aria-hidden="true">{isDark ? "Light" : "Dark"}</span>
          <span>{isDark ? "โหมดสว่าง" : "โหมดมืด"}</span>
        </button>
      </header>

      <main id="auth-main" className="ipass-auth__main">
        <Artwork />

        <section className="ipass-card" aria-labelledby="auth-title">
          <div className="ipass-card__head">
            <h1 id="auth-title">{isRegister ? "สร้างบัญชีใหม่" : "เข้าสู่ระบบ"}</h1>
            <p>
              {isRegister
                ? "กรอกรหัสนิสิตและข้อมูลส่วนตัวเพื่อเริ่มใช้งาน IPASS"
                : "นิสิตใช้รหัสนิสิตหรืออีเมล อาจารย์ใช้อีเมลมหาวิทยาลัย"}
            </p>
          </div>

          <form className="ipass-form" onSubmit={handleSubmit}>
            <div className="ipass-field">
              <label htmlFor="identifier">
                {isRegister ? "รหัสนิสิต" : "รหัสนิสิตหรืออีเมลมหาวิทยาลัย"} <span className="ipass-required" aria-hidden="true">*</span>
              </label>
              <input
                id="identifier"
                name="identifier"
                inputMode={isRegister ? "numeric" : "email"}
                autoComplete="username"
                placeholder={isRegister ? "รหัสนิสิต 11 หลัก" : "รหัสนิสิต หรือ name@msu.ac.th"}
                maxLength={isRegister ? 11 : undefined}
                required
              />
            </div>

            {isRegister && (
              <div className="ipass-field">
                <label htmlFor="full-name">
                  ชื่อ–นามสกุล <span className="ipass-required" aria-hidden="true">*</span>
                </label>
                <input
                  id="full-name"
                  name="full-name"
                  type="text"
                  autoComplete="name"
                  placeholder="ชื่อ นามสกุล"
                  required
                />
              </div>
            )}

            {isRegister && (
              <div className="ipass-field">
                <label htmlFor="email">
                  อีเมลมหาวิทยาลัย <span className="ipass-required" aria-hidden="true">*</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="รหัสนิสิต@msu.ac.th"
                  required
                />
              </div>
            )}

            <PasswordInput
              id="password"
              label="รหัสผ่าน"
              autoComplete={isRegister ? "new-password" : "current-password"}
            />

            {isRegister && (
              <PasswordInput id="confirm-password" label="ยืนยันรหัสผ่าน" autoComplete="new-password" />
            )}

            <button className="ipass-btn ipass-btn--primary" type="submit" disabled={pending}>
              {pending
                ? isRegister
                  ? "กำลังสร้างบัญชี…"
                  : "กำลังเข้าสู่ระบบ…"
                : isRegister
                  ? "สร้างบัญชี"
                  : "เข้าสู่ระบบ"}
            </button>

            <div className="ipass-divider">หรือเข้าสู่ระบบด้วย</div>

            <button
              className="ipass-btn ipass-btn--ghost"
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
            >
              <GoogleIcon />
              {googleLoading ? "กำลังเชื่อมต่อ Google…" : "เข้าสู่ระบบด้วย Google"}
            </button>

            {(notice || urlNotice) && (
              <p className="ipass-notice" role="status">
                {notice || urlNotice}
              </p>
            )}
          </form>

          <p className="ipass-switch">
            {isRegister ? "มีบัญชีอยู่แล้ว? " : "ยังไม่มีบัญชี? "}
            <Link href={isRegister ? "/login" : "/register"}>
              {isRegister ? "เข้าสู่ระบบ" : "สร้างบัญชีใหม่"}
            </Link>
          </p>
        </section>

        <footer className="ipass-auth__footer">IPASS · Intelligent Programming Assessment</footer>
      </main>
    </div>
  );
}
