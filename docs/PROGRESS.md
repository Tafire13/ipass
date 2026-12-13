# บันทึกความคืบหน้า IPASS

อัปเดตล่าสุด 13 ธันวาคม 2026
โปรเจคที่แก้ไข: `C:\Users\IT-LAB\ipass` (โปรเจคที่รัน dev server)

## สถานะวันที่ 13 ธันวาคม 2026

### ชุดงานบน Choku สำหรับรวมเข้า master

รวมตัวแก้ไขโค้ด การรัน Docker การประเมินด้วย LLM การล็อกข้อที่ผ่าน แดชบอร์ดอาจารย์ทดลอง และเอกสารฐานข้อมูลไว้ในชุดเดียว การสร้างตารางชั้นเรียนยังเป็นข้อเสนอ ไฟล์ตั้งค่าและผลสอบในเครื่องไม่รวมในชุดงานนี้ ยังไม่ได้ทดสอบการทำงานครบทุกขั้นตอน

### ข้อเสนอการสร้างวิชาและเข้าชั้นเรียน

ตรวจ schema และ migration ในโครงการแล้ว พบว่า exams มี opens_at และ closes_at แต่ยังไม่มีความสัมพันธ์กับชั้นเรียน ส่วน /api/courses/join ยังเก็บการเข้าร่วมด้วยคุกกี้

เสนอเพิ่ม courses สำหรับรหัสและชื่อวิชา, sections สำหรับกลุ่มเรียนที่ผูกกับวิชา อาจารย์ ภาคเรียน ปีการศึกษา และรหัสเข้าร่วม, enrollments สำหรับสมาชิกโดยบังคับคู่ section_id กับ student_id ไม่ให้ซ้ำ นิสิตที่เข้าสู่ระบบแล้วกรอกรหัสเข้าร่วมและยืนยันข้อมูลจากบัญชี เซิร์ฟเวอร์ตรวจบทบาทและใช้รหัสผู้ใช้จาก session

ถ้าหนึ่งรอบสอบใช้กับกลุ่มเดียว ให้เพิ่ม exams.section_id หากสอบร่วมหลายกลุ่มให้ใช้ตารางเชื่อม exam_sections แยกสิทธิ์เข้าชั้นเรียนออกจากรายชื่อผู้มีสิทธิ์สอบเฉพาะรอบ ข้อเสนอนี้ยังไม่ได้แก้ฐานข้อมูล

ตรวจเพดานโทเคนจาก API ของเซิร์ฟเวอร์อาจารย์ พบว่า qwen3.6-35b-a3b รับได้ 114,688 โทเคน และ qwen4-35b-a3b-th รับได้ 245,760 โทเคน ทั้งคู่ตอบได้สูงสุด 16,384 โทเคนต่อครั้ง ส่วนเว็บตั้งไว้ 4,096 โทเคนต่อคำตอบ ข้อมูลนี้ไม่ระบุโควตาคงเหลือของบัญชี

ตรวจสถานะ LLM ผ่านรายการโมเดล ได้ HTTP 200 และพบโมเดลที่ตั้งไว้ แต่ไม่มีข้อมูลโทเคนคงเหลือในส่วนหัวที่ตรวจ ตัวตรวจโค้ดตั้ง max_tokens ไว้ 4096 ต่อคำตอบและยังไม่เก็บ usage รายคำขอ

ตรวจการเชื่อมต่อ Supabase ในเครื่อง พบว่าแอปใช้ publishable key เรียก RPC ยังไม่ได้ยืนยันสิทธิ์สร้างตารางของบัญชีใน Dashboard และไม่ได้เปลี่ยนโครงสร้างฐานข้อมูล

### แดชบอร์ดอาจารย์

เพิ่ม `/dashboard` สำหรับบทบาท `INSTRUCTOR` และพานิสิตไป `/home` หลังเข้าสู่ระบบ ตรวจบทบาทจาก session ฝั่งเซิร์ฟเวอร์ ชื่ออีเมลอย่างเดียวไม่ให้สิทธิ์อาจารย์ บัญชีอาจารย์ทดสอบใช้รหัสผ่านเฉพาะเครื่องผ่าน `IPASS_DEMO_INSTRUCTOR_HASH` ในโหมดพัฒนา ไม่สร้างผู้ใช้ใน Supabase หรือบัญชี Google หน้าเว็บสมัครนิสิตและ API ตรวจอีเมลให้ตรงกับรหัสนิสิต 11 หลักตามด้วย @msu.ac.th

แดชบอร์ดกรองกลุ่มเรียนและเปิดรายละเอียดกำหนดสอบจากข้อมูลตัวอย่าง สรุปคะแนนเต็ม เกณฑ์ผ่าน และจำนวนบัญชีที่ผ่านโจทย์ในรอบทดลองจากเครื่องเซิร์ฟเวอร์ เมื่อใช้งานจริงยังต้องเชื่อมรายวิชากับอาจารย์ในฐานข้อมูล

### ความคล้ายของ Output และเกณฑ์ผ่าน

หน้า /exam แสดงเปอร์เซ็นต์ต่ำสุดจากผลประเมินอัลกอริทึม ภาพรวม Output และทุกเคส เมื่อถึง IPASS_DEMO_THRESHOLD (เริ่มต้น 95%) ได้เต็ม 100 คะแนน ล็อกการส่งซ้ำฝั่งเซิร์ฟเวอร์และซ่อนปุ่มส่ง แต่ยังรันตัวอย่างได้ เก็บเฉพาะผลผ่านใน .ipass-local/awards แยกตามบัญชี IPASS_DEMO_ROUND และโจทย์ ยังไม่ผูกกับรอบสอบจริงหรือหน้าตั้งค่าของอาจารย์

### ตรวจสาเหตุข้อความ LLM ตอบไม่สมบูรณ์

ใน `app/api/exam/run/review.ts` ข้อความนี้เกิดหลัง API ตอบ HTTP สำเร็จ หากไม่มีผลลัพธ์แรก ค่า `finish_reason` ไม่ใช่ `stop` โมเดลปฏิเสธคำขอ หรือ `message.content` ไม่ใช่ข้อความ ยังไม่พบข้อมูลใน log ที่ชี้ว่าเกิดจากเงื่อนไขใด การตั้ง `max_tokens` เดิมไว้ 2048 จึงยังไม่ยืนยันว่าคำตอบถูกตัด

### ปรับการอ่านหน้า /exam

แยกสไตล์หน้าไปไว้ใน app/exam/exam-layout.css ใช้ขนาดเนื้อหา 15–16px ป้ายกำกับ 13–14px และโค้ด 16px จัดตัวอย่างทั้ง 3 ชุดเป็นตาราง บนจอเล็กเรียงโจทย์ ตัวแก้ไข และผลรันเป็นคอลัมน์เดียว

พบว่า CSS เดิมที่ยังอยู่ในไฟล์ของ dev server จำกัดแถวแรกไว้ 43px จนบังตัวแก้ไขและปุ่มรัน เปลี่ยนชื่อคลาสหน้าใช้คำนำหน้า ipass- และจัดส่วนเขียนโค้ดกับผลรันด้วย flex แนวตั้งตามความสูงของเนื้อหา

### Docker Desktop ขอแชร์โฟลเดอร์ทุกครั้งที่รัน

เปลี่ยนจากการแชร์โฟลเดอร์ชั่วคราวของ Windows ผ่าน bind mount เป็นส่งโค้ดและข้อมูลตัวอย่างผ่าน stdin ตัวรันอ่านโค้ดตามจำนวนไบต์ UTF-8 ลงไฟล์ใน tmpfs ของแต่ละ container แล้วส่งข้อมูลที่เหลือให้โปรแกรม ใช้ image เดิมได้โดยไม่ต้องแชร์โฟลเดอร์บนเครื่องเซิร์ฟเวอร์

### ตัวแก้ไขโค้ดใน /exam

แก้ปัญหาพื้นที่พิมพ์ถูกบีบเหลือ 38 พิกเซลจาก CSS ของช่องเลขบรรทัดเดิม แยกสไตล์ไว้ใน `app/exam/code-editor.css` ใช้คลาสเฉพาะและคอลัมน์เดียวเต็มกรอบ ให้ CodeMirror จัดเลขบรรทัดเอง

เปลี่ยนช่องเขียนคำตอบเป็น CodeMirror ใน `app/exam/code-editor.tsx` แสดงสีตามภาษา เลขบรรทัด ตำแหน่งเคอร์เซอร์ และวงเล็บคู่ ใช้ Tab และ Shift+Tab เพิ่มหรือลดย่อหน้า กด Esc แล้ว Tab เพื่อย้ายโฟกัสออกจากตัวแก้ไข

ปุ่ม **จัดรูปแบบโค้ด** โหลด Ruff สำหรับ Python หรือ clang-format สำหรับ C, C++ และ Java มาทำงานในเบราว์เซอร์ กด Ctrl+Z เพื่อย้อนกลับได้ ระบบจัดรูปแบบเมื่อกดปุ่มเท่านั้น และล็อกการแก้ไขระหว่างรันหรือส่งคำตอบ

แก้ข้อผิดพลาดที่ import ไฟล์ตัวแก้ไขก่อนสร้างไฟล์แล้ว Next.js คอมไพล์หน้าได้และสร้างไฟล์ WebAssembly ทั้งสองชุด ยังไม่ได้ทดลองกดจัดรูปแบบในเบราว์เซอร์

### การโหลดหน้าสอบ

เพิ่ม `app/exam/loading.tsx` ให้ Next.js สร้าง Suspense boundary ครอบหน้า `/exam` เพื่อแสดงสถานะระหว่างรอ `requireUser()` อ่าน session ของแต่ละคำขอ เมื่อไม่มี session ระบบยังส่งผู้ใช้ไป `/login` ก่อนแสดงข้อสอบ

ตรวจ Git แล้วใช้ `git pull --ff-only origin master` อัปเดต `master` จาก `4a1f8c9` เป็น `c3fc3a0` ซึ่งเพิ่ม `.obsidian/` ใน `.gitignore` ส่วน `Choku` และ `AAAAA` ไม่มีการอัปเดต

เพิ่ม [พจนานุกรมข้อมูล](../database/DATA-DICTIONARY.md) ครบ 102 ฟิลด์ พร้อมชนิดข้อมูล คีย์ และค่าเริ่มต้น

ตรวจเส้นทางใน `app/` และเทียบการเรียกข้อมูลกับ SQL ใน `database/migrations/` บันทึกวันที่ 10 ธันวาคมระบุว่าสร้าง 13 ตารางบน Supabase แล้ว รอบนี้ไม่ได้ตรวจฐานข้อมูลสด

| หน้า | การทำงาน |
| --- | --- |
| `/login` | เข้าด้วยรหัสนิสิตและรหัสผ่าน หรือ Google ของมหาวิทยาลัย |
| `/register` | สมัครบัญชีนิสิตด้วยรหัสนิสิต 11 หลักและอีเมล @msu.ac.th |
| `/home` | ดูและเข้าร่วมวิชาตัวอย่าง เก็บการเข้าร่วมในคุกกี้ |
| `/home/courses/[sectionId]` | แสดงวิชาและรายการสอบตัวอย่าง ปุ่มเข้าสอบยังไม่เปิดหน้าโจทย์ |
| `/exam` | เปิดผ่าน URL หลังเข้าสู่ระบบ รัน Python, C, C++ และ Java ผ่าน Docker ในโหมดพัฒนา เลือกส่งโค้ดและผลรันให้ LLM ตรวจได้ เก็บคะแนนเต็มเมื่อผ่านในเครื่องเซิร์ฟเวอร์ |

`/` ส่งไป `/login`, `/dashboard` หรือ `/home` ตาม session และบทบาท

| ข้อมูล | ตาราง |
| --- | --- |
| บัญชีและสิทธิ์ | `users`, `roles` |
| การสอบและผู้มีสิทธิ์สอบ | `exams`, `exam_whitelists` |
| โจทย์ในชุดสอบและกรณีทดสอบ | `problems`, `exam_problems`, `test_cases` |
| ภาษาและไลบรารี | `languages`, `problem_languages`, `problem_libraries` |
| คำตอบ ผลทดสอบ และคะแนน | `submissions`, `submission_test_results`, `evaluation_results` |

แอปเรียก Supabase ผ่าน `lib/supabase.ts` เฉพาะงานบัญชี ได้แก่ `ipass_register`, `ipass_login` และ `ipass_google_signin` ส่วนรายวิชา กลุ่มเรียน และการลงทะเบียนยังไม่มีตารางใน migration ปัจจุบัน

### ทดลองส่งคำตอบให้ LLM ตรวจ

ปุ่มส่งคำตอบรันครบ 3 ตัวอย่างแล้วส่งให้ LLM ประเมินโดยตรงด้วย prompt V4 โมเดลตอบ `logic_similarity`, `output_similarity`, `case_percentages` และ `confident` ระบบใช้เปอร์เซ็นต์จากโมเดลและตัดข้อความอิสระออกทั้งหมด แสดงเฉพาะเปอร์เซ็นต์เดียว ไม่บอกวิธีแก้หรือบรรทัดที่ต้องแก้ ปุ่มรันตัวอย่างแสดงเฉพาะผล Docker ดู [รายละเอียด](../runner/README.md)

ยกเลิกสูตร Levenshtein และการนับคะแนนจากเกณฑ์ 4 ข้อ เก็บช่องว่าง แท็บ และ CR/LF ขณะกรองผลรัน ตรวจช่วง 0–100 จำนวนเคส ความมั่นใจ และความสอดคล้องกับผลจริง หากไม่ครบจะไม่แสดงเปอร์เซ็นต์ทดแทน ยังไม่ได้ทดลองเรียกโมเดลด้วย prompt ใหม่

API กำหนดชื่อไฟล์และข้อมูลทดสอบเอง ปฏิเสธไฟล์แนบและฟิลด์นอกสัญญา กรองคอมเมนต์และข้อความในสำเนาสำหรับ LLM ส่งผลที่กรองข้อความอิสระแล้ว พร้อมสถานะและผลเปรียบเทียบ ไม่ส่ง stderr ตัวกรองอาจตีความไวยากรณ์ซับซ้อนคลาดเคลื่อนและยังไม่รับประกันการป้องกัน prompt injection ทุกแบบ

ตรวจความพร้อมหลังปรับสูตรเทียบผลแล้ว เว็บพอร์ต 3000 ส่งผู้ที่ยังไม่มี session จาก `/exam` ไป `/login` ตามที่กำหนด Docker Desktop ติดต่อได้และพบ image `ipass-runner:local` ตั้งค่า LLM ครบและเคยอ่านรายชื่อโมเดลได้แล้ว ยังไม่ได้ทดลองส่งคำตอบผ่านหน้าเว็บครบทุกขั้นตอน

### ตรวจความเข้ากันของผลประเมินกับฐานข้อมูล

เทียบ API กับ migration 0001 แล้ว ณ วันที่ 13 ธันวาคม 2026 เส้นทางส่งตรวจบันทึกผลผ่านในเครื่อง ยังไม่ได้เขียนลง Supabase หรือตรวจ schema สด

| ข้อมูลจากเซิร์ฟเวอร์ | แนวทางจัดเก็บที่เสนอ |
| --- | --- |
| `logic_similarity` | `evaluation_results.logic_similarity` ช่วง 0–100 ใช้ NULL เมื่อประเมินไม่ได้ |
| ความมั่นใจ | ตรวจ confident ก่อนแสดงผล |
| `output_similarity` และ `case_percentages` | ยังไม่มีคอลัมน์เฉพาะ เสนอเก็บเปอร์เซ็นต์รายเคสใน submission_test_results และเก็บภาพรวมจาก LLM แยกต่างหาก ความคล้ายระดับตัวอักษรต่างจาก semantic_similarity |
| ผลรันแต่ละเคส | ใช้ stdout จาก results ฝั่งเซิร์ฟเวอร์ลง `submission_test_results.actual_output` คู่กับ test_case_id จริง |

ต้องตรวจสิทธิ์และผูก exam_problem_id, student_id และ language_id ก่อนสร้าง submissions แล้วใช้ submission_id กับผลรายเคสและผลประเมิน ระบุ evaluation_method ตามผลจริง ฐานข้อมูลอนุญาตผลประเมินหนึ่งแถวต่อการส่ง ห้ามถือค่าเริ่มต้น final_score หรือ library_compliant เป็นผลตรวจจริง

## 1. ภาพรวม ณ วันที่ 8 ธันวาคม 2026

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

## 8. แนวทางพัฒนาต่อ ณ วันที่ 10 ธันวาคม 2026

1. ทดสอบ Google login ด้วยบัญชี `@msu.ac.th` จริง — สำเร็จแล้วหนึ่งบัญชี (มี `google_sub` ในฐานข้อมูล) เหลือทดสอบปฏิเสธบัญชีนอกโดเมนและบัญชีถูกระงับ
2. ตัดสินใจ schema ระหว่าง `schema.sql` กับ ERD ใหม่ แล้วทำ migration
3. วางโครง FastAPI และ API contract สำหรับ auth/courses/problems/exams
4. ทำ Docker runner proof-of-concept และ grading flow
5. เพิ่ม integration test สำหรับเส้นทาง login → home และการป้องกันหน้าที่ต้องมี session
