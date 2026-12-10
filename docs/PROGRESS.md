# บันทึกความคืบหน้า IPASS

อัปเดตล่าสุด: 8 ธันวาคม 2026  
โปรเจคที่แก้ไข: `C:\Users\IT-LAB\ipass` (โปรเจคที่รัน dev server)

## 1. ภาพรวมสถานะโปรเจค

- Frontend: Next.js 16.4.6, React 19.3.0, TypeScript, Tailwind v4 ผ่าน Turbopack
- Authentication: next-auth v4 + Google OAuth จำกัดเฉพาะอีเมล `@msu.ac.th`
- Database: มี draft schema ใน `database/schema.sql` แต่ยังไม่มี migration หรือการเชื่อมต่อจากแอป
- Backend: ยังไม่มี FastAPI
- Code runner: ยังไม่มี Docker runner
- AI evaluation: ยังไม่มี Ollama integration
- เอกสาร: มี ER diagram, DFD และแผนพัฒนา 12 สัปดาห์ใน `docs/` และ `database/`

## 2. งานที่ทำในรอบนี้

### 2.1 แก้ปัญหา CSS ไม่ถูกโหลด

**อาการ:** หน้าเว็บแสดงผลเหมือนไม่ได้ตกแต่ง แม้ `app/globals.css` จะมี CSS ของ IPASS ครบแล้ว

**สาเหตุ:** cache ของ `.next` / Turbopack ค้าง CSS เวอร์ชันเก่าจาก template ของ create-next-app ทำให้ dev server เสิร์ฟ CSS เก่า (14,705 bytes) แทน CSS ปัจจุบัน (26,599 bytes) แม้ไฟล์ต้นฉบับจะถูกต้อง

**วิธีแก้:**

```powershell
Remove-Item -Recurse -Force .next
npm run dev
```

**ผลลัพธ์:** CSS ที่เสิร์ฟมีคลาส `.auth-shell`, `.intro-panel` ฯลฯ ครบ และ computed style ถูกต้อง

**หมายเหตุ:** หากเกิดซ้ำให้ล้าง `.next` ก่อนเริ่ม dev และกด `Ctrl+Shift+R` ใน browser หนึ่งครั้ง

### 2.2 ปรับโครงสร้างเส้นทาง

| Path | การทำงาน |
|---|---|
| `/` | ตรวจ session แล้ว redirect ไป `/home` หรือ `/login` |
| `/login` | หน้าเข้าสู่ระบบ |
| `/register` | หน้าสมัครสมาชิก |
| `/home` | หน้าหลังเข้าสู่ระบบ ต้องมี session |
| `/dashboard` | redirect ไป `/home` เพื่อรองรับลิงก์เก่า |

การเปลี่ยนแปลงที่เกี่ยวข้อง:

- Google sign-in callback เปลี่ยนจาก `/dashboard` เป็น `/home`
- ปุ่มออกจากระบบ redirect ไป `/login`
- NextAuth `pages.signIn` และ `pages.error` เปลี่ยนเป็น `/login`
- ลิงก์แท็บ login/register และโลโก้ใน `AuthPage` ชี้ไป `/login` / `/register`
- หน้า `/login` และ `/register` ยังแสดงผลได้โดยไม่ต้องมี session
- หน้า `/home` และ `/` ใช้ `connection()` และ `instant = false` เพื่อให้ทำงานถูกต้องกับ Cache Components

### 2.3 แก้ไขเพิ่มเติม

- แก้ TypeScript error ใน `auth.ts` จากฟิลด์ `email_verified` และ `hd` ของ Google profile ซึ่งทำให้ `next build` ไม่ผ่าน
- แก้ lint error เดิมใน `app/auth-page.tsx` เรื่องการเรียก `setState` ภายใน `useEffect` โดยเปลี่ยนไปใช้ `useSyncExternalStore` และคงพฤติกรรมการแสดงข้อความ error จาก query string ไว้เหมือนเดิม

### 2.4 ปรับหน้า `/home` เป็นหน้าจอเลือกสอบ

- เปลี่ยนหน้า welcome เดิมเป็นหน้าจอเลือกสอบตามภาพตัวอย่าง
- Header แสดงชื่อและอีเมลผู้ใช้จาก session พร้อมปุ่มออกจากระบบแบบไอคอน
- Toolbar มีตัวกรองสถานะ ช่องค้นหาการสอบ และปุ่มสลับการเรียงตามวันสอบ
- แสดงการ์ดสอบ 4 ใบ พร้อมเลขลำดับแบบจาง ๆ ตามภาพตัวอย่าง และรองรับมือถือเป็น 1 คอลัมน์
- ข้อมูลการสอบเป็น mock data ใน `app/home/exam-list.tsx` ยังไม่เชื่อมต่อฐานข้อมูล
- ปุ่ม “เข้าสอบ” / “เริ่มฝึก” แสดงข้อความแจ้งว่าระบบสอบจริงจะเปิดใช้งานในขั้นถัดไป
- หน้า `/home` ยังคงต้องมี session และใช้ `connection()` + `instant = false` สำหรับ Cache Components

## 3. ไฟล์ที่สร้าง / แก้ไข / ลบ

### สร้างใหม่

- `app/login/page.tsx`
- `app/home/page.tsx`
- `app/home/exam-list.tsx`
- `app/home/sign-out-button.tsx`

### แก้ไข

- `app/page.tsx` — redirect ตาม session
- `app/dashboard/page.tsx` — redirect ไป `/home`
- `app/home/page.tsx` — หน้าจอเลือกสอบและข้อมูลผู้ใช้จาก session
- `app/home/sign-out-button.tsx` — ปุ่มออกจากระบบแบบไอคอน
- `app/auth-page.tsx` — ลิงก์, callback, ข้อความ error และ lint fix
- `auth.ts` — เปลี่ยนหน้า sign-in/error และแก้ type ของ Google profile
- `app/globals.css` — เพิ่มสไตล์ `.exam-*` สำหรับหน้าจอเลือกสอบ

### ลบ

- `app/dashboard/sign-out-button.tsx` — ย้ายการใช้งานไปที่ `app/home/sign-out-button.tsx`

## 4. ผลตรวจสอบ

รันคำสั่งต่อไปนี้ผ่านทั้งหมด:

```powershell
npm run lint
npm run build
```

ผลทดสอบเส้นทางบน dev server:

```text
/            -> 307 /login
/login       -> 200
/register    -> 200
/home        -> 307 /login   (เมื่อยังไม่เข้าสู่ระบบ)
/dashboard   -> 307 /home
```

ตรวจสอบเพิ่มเติม:

- CSS มี `.auth-shell` และ `.intro-panel` ครบ
- ไม่มี console error ในหน้า login/register
- หน้า `/login?error=AccessDenied` แสดงข้อความแจ้งเตือนถูกต้อง
- ทดสอบกดปุ่ม Google บนหน้า `/login`: ระบบ redirect ไป `accounts.google.com` พร้อม `hd=msu.ac.th` และ redirect URI `http://localhost:3000/api/auth/callback/google` ได้ถูกต้อง (ยังไม่ได้ login สำเร็จจริงเพราะไม่มีบัญชีทดสอบ)
- ทดสอบหน้า `/home` ด้วย session จำลอง: แสดง 4 การ์ด, ค้นหา, ตัวกรอง, สลับการเรียงตามวันสอบ และข้อความแจ้งเตือนเมื่อกดปุ่มสอบทำงาน โดยไม่มี console error

## 5. วิธีรันโปรเจค

```powershell
cd C:\Users\IT-LAB\ipass
npm install
npm run dev
```

เปิด `http://localhost:3000`

ถ้า CSS หรือ build มีปัญหาเกี่ยวกับ cache:

```powershell
Remove-Item -Recurse -Force .next
npm run dev
```

## 6. สิ่งที่ยังค้างอยู่ / ข้อควรระวัง

1. **Google OAuth credentials** — เติม `GOOGLE_CLIENT_ID` และ `GOOGLE_CLIENT_SECRET` ใน `.env.local` แล้ว และทดสอบว่า redirect ไปหน้า Google ได้ถูกต้อง แต่ยังไม่ได้ทดสอบ login สำเร็จจริงด้วยบัญชี `@msu.ac.th`
2. **การทดสอบหน้า `/home` แบบมี session** — ทดสอบ UI ด้วย session จำลองที่เซ็นด้วย `NEXTAUTH_SECRET` แล้ว แต่ยังไม่ได้ทดสอบ Google login จริงจนถึง callback
3. **Backend และฐานข้อมูล** — ยังไม่มี FastAPI, migration, Docker runner หรือ Ollama integration
4. **Schema กับ DFD ไม่ตรงกัน** — `database/schema.sql` เป็น draft เก่าที่มี `courses`/`enrollments`/`exam_participants` ขณะที่ DFD อ้าง ERD ใหม่ซึ่งใช้ `exam_whitelists`, `languages`, `evaluation_results` ฯลฯ ต้องตัดสินใจเลือก source of truth ก่อนทำ migration
5. **AGENTS.md ถูกแก้โดย Next.js** — `next dev` เขียนบล็อก `nextjs-agent-feedback` อัตโนมัติเมื่อเปิด `experimental.agentFeedback` จึงอาจเห็น `M AGENTS.md` ใน git status
6. **ไฟล์ฐานข้อมูลที่มีอยู่เดิม** — `database/ER-DIAGRAM.md` และไฟล์ `database/erdplus-*` เป็นงานของผู้ใช้ที่มีอยู่ก่อน ไม่ได้ถูกแก้ไขในรอบนี้
7. **ข้อมูลการสอบเป็น mock** — รายการสอบ วันที่ และรหัสวิชาใน `app/home/exam-list.tsx` เป็นข้อมูลตัวอย่าง ยังไม่ผูกกับฐานข้อมูล และปุ่ม “เข้าสอบ” ยังไม่นำไปหน้าทำข้อสอบจริง

## 7. อัปเดต 10 ธันวาคม 2026 — Login/Register เชื่อม Supabase

- สร้าง schema จริงบน Supabase (project `tvszekhbwupuhmslnsvo`) ครบ 13 ตารางตาม `database/schema.sql` พร้อม seed `roles` และ `languages`, เพิ่ม index ของ FK ทุกตาราง
- เพิ่ม RLS ทุกตารางแบบไม่มี policy และ revoke สิทธิ์ตารางจาก `anon`/`authenticated` เพื่อไม่ให้ publishable key อ่าน `users.password_hash` ได้
- เพิ่มฟังก์ชัน `ipass_register` และ `ipass_login` (`SECURITY DEFINER`, `search_path = ''`) โดย hash รหัสผ่านด้วย bcrypt ผ่าน `pgcrypto` ภายในฐานข้อมูล
- เพิ่ม `CredentialsProvider` ใน `auth.ts` ควบคู่กับ Google, เก็บ `id`/`role` ลง JWT และ session
- เพิ่ม `POST /api/register` และเชื่อมฟอร์มใน `app/auth-page.tsx` → สมัคร/เข้าสู่ระบบสำเร็จแล้วไปที่ `/home`
- เพิ่ม `lib/supabase.ts` (เรียก RPC ฝั่งเซิร์ฟเวอร์เท่านั้น) และ `types/next-auth.d.ts`
- ไฟล์ migration: `database/migrations/20261210_0001_init_schema_and_auth.sql`
- เพิ่ม Google OAuth: ตรวจอีเมล `@msu.ac.th` ที่ผ่านการ verify + `hd` ฝั่งเซิร์ฟเวอร์, ฟังก์ชัน `ipass_google_signin` ผูก/สร้างบัญชี STUDENT และปฏิเสธบัญชี `SUSPENDED`, เก็บ `user_id`/`role` จากฐานข้อมูลลง JWT (migration `20261210_0002_google_signin.sql`)
- ปรับหน้า `/login` และ `/register` ตามดีไซน์ใหม่ (`app/auth-page.tsx` + `app/auth.css`): การ์ดกลางจอ, ภาพประกอบสองข้าง, สลับโหมดสว่าง/มืด, แสดงรหัสผ่านได้, ปุ่ม Google
- ล็อกไม่ให้ผู้ใช้ที่ล็อกอินแล้วกลับไปหน้า `/login` หรือ `/register`: การ์ดฝั่งเซิร์ฟเวอร์ (`app/auth-guard.ts`) ตอบ `307` ไป `/home`, ฝั่ง client เช็ค `/api/auth/session` ซ้ำเมื่อ `pageshow` (รองรับ bfcache) และเปลี่ยนประวัติเบราว์เซอร์ด้วย `router.replace`/`location.replace`
- เปลี่ยนการเข้าสู่ระบบด้วยรหัสผ่านเป็น **รหัสนิสิต 11 หลัก** (ยังรับอีเมลได้ด้วย) และบังคับกรอกรหัสนิสิตตอนสมัคร (migration `20261210_0003_login_identifier.sql`, RPC `ipass_login` รับ `p_identifier`)
- ทดสอบแล้ว: register `201`, login ถูกต้อง → `/home` `200`, รหัสผ่านผิด → `401`, ไม่มี session เข้า `/home` → `307 /login`, ยิง REST ตรงที่ตาราง `users` → `401 permission denied`
- ทดสอบเพิ่ม: รหัสนิสิตผิดรูปแบบ → `400 invalid_student_no`, รหัสนิสิตซ้ำ → `409 student_no_exists`, อีเมลนอกโดเมน → `400 invalid_email`, รหัสผ่านสั้น → `400 weak_password`, login ด้วยอีเมลก็ยังใช้ได้
- `npm run lint`, `npx tsc --noEmit`, `npm run build` ผ่านทั้งหมด

## 8. แนวทางพัฒนาต่อ

1. ทดสอบ Google login ด้วยบัญชี `@msu.ac.th` จริง — สำเร็จแล้วหนึ่งบัญชี (มี `google_sub` ในฐานข้อมูล) เหลือทดสอบปฏิเสธบัญชีนอกโดเมนและบัญชีถูกระงับ
2. ตัดสินใจ schema ระหว่าง `schema.sql` กับ ERD ใหม่ แล้วทำ migration
3. วางโครง FastAPI และ API contract สำหรับ auth/courses/problems/exams
4. ทำ Docker runner proof-of-concept และ grading flow
5. เพิ่ม integration test สำหรับเส้นทาง login → home และการป้องกันหน้าที่ต้องมี session
