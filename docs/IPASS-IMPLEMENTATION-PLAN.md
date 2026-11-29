# แผนพัฒนาระบบ IPASS

## สถานะปัจจุบันจาก repository

- มีหน้าเข้าสู่ระบบ/สมัครสมาชิก และหน้า dashboard เบื้องต้นด้วย Next.js
- มี Google OAuth ผ่าน Auth.js และจำกัดโดเมนอีเมล `msu.ac.th` แต่ session ยังเป็น JWT; ยังไม่ผูกกับ `app_users` และ `user_roles`
- มี PostgreSQL schema draft ครอบคลุมบัญชี รายวิชา โจทย์ การสอบ submission ผลตรวจ คะแนน และ audit events
- ยังไม่พบ FastAPI backend, การเชื่อมต่อฐานข้อมูลจากแอป, migrations, Docker code runner หรือ deployment configuration
- ยังไม่พบ Ollama integration ใน repository; schema ปัจจุบันมี `problems.category` แต่ยังไม่เห็นฟิลด์ difficulty score ตามกติกาผลิตภัณฑ์ จึงควรตรวจ requirement ก่อนปรับ schema

## ขอบเขต MVP

ทำระบบจัดการสอบเขียนโปรแกรมสำหรับ 3 บทบาท: Admin, Teacher และ Student โดยให้อาจารย์จัดรายวิชา/กลุ่มเรียน คลังโจทย์และการสอบ นักศึกษาส่งโค้ดให้ runner ตรวจ ใช้ private Ollama ช่วยประเมิน algorithm และให้อาจารย์ตรวจทานก่อนประกาศคะแนน

ยังไม่รวม mobile app, analytics ขั้นสูง, ระบบหลายสถาบัน หรือการรองรับภาษาโปรแกรมจำนวนมาก เป้าหมายคือให้หนึ่งเส้นทางสอบทำงานได้ตั้งแต่ตั้งค่าจนประกาศผล ส่วน export คะแนนไป Excel/Sheets จัดเป็นงานหลัง MVP เว้นแต่เป็นข้อกำหนดส่งงานหลัก

## สมมติฐานการวางแผน

- ตัวอย่าง timeline 12 สัปดาห์ สำหรับสมาชิก 2 คนทำงานต่อเนื่องใกล้เคียงเต็มเวลา; ถ้าทำควบคู่กับการเรียนให้ขยายตามเวลาจริง
- ใช้ Next.js เป็น frontend, FastAPI เป็น API, PostgreSQL เป็นฐานข้อมูล, Docker แยกการรันโค้ด และ Ollama แบบ private ตามบริบท repo
- deployment เป้าหมายเป็น single-server; endpoint ของ Ollama และ secrets ต้องไม่ออกไป browser/client
- แผนภาพ SVG สรุปเป็นช่วงละ 2 สัปดาห์; งาน runner และ grading อาจเหลื่อมกันในสัปดาห์ handoff เมื่อ interface พร้อม
- Google login เป็นวิธีเข้าสู่ระบบหลักตาม schema ปัจจุบัน
- required test cases ทุกข้อที่จำเป็นต้องผ่าน threshold 95% และ algorithm check ต้องผ่าน; คะแนนรวมคำนวณแบบ deterministic ตาม policy ที่อนุมัติ
- ผลจาก Ollama ต้องตรวจ schema/ค่าก่อนใช้ และส่งให้โมเดลเฉพาะข้อมูลที่อนุมัติไว้; ความล้มเหลวของโมเดลต้องมีสถานะและเส้นทางให้อาจารย์ตรวจ
- การวางแผนนี้ไม่กำหนดนโยบายคะแนน จำนวนครั้งที่ส่ง หรือข้อกำหนดสอบที่ยังไม่ได้ยืนยัน

## แบ่งความรับผิดชอบสองคน

| ผู้รับผิดชอบ | งานหลัก | งานร่วม/ส่งมอบ |
|---|---|---|
| **คน A — งานผู้ใช้และกระบวนการเรียนการสอน** | สรุป user flow/acceptance criteria; พัฒนา UI สำหรับ Admin/Teacher/Student; จัดการรายวิชา กลุ่มเรียน และ roster; UI คลังโจทย์และตั้งข้อสอบ; หน้าทำข้อสอบ/ส่งโค้ด; หน้าตรวจทานคะแนนและประกาศผล | ร่วมกำหนด API contract และ grading policy; review authorization; ทำ acceptance walkthrough กับคน B |
| **คน B — ข้อมูล API และระบบประมวลผล** | FastAPI project; migrations และการเชื่อม PostgreSQL; ผูก Google identity กับบัญชี/roles; API ของรายวิชา โจทย์ ข้อสอบ และ roster; submission API; Docker runner; testcase scoring; AI evaluation adapter; audit/deployment | ร่วมทบทวน user flow; ทำ API integration กับคน A; ออกแบบ sandbox และตรวจการป้องกัน hidden-test leakage |
| **ทั้งคู่** | ล็อก schema/API และนโยบายที่กระทบทั้งระบบ, review code ข้ามส่วน, integration, acceptance, demo และเอกสารส่งมอบ | ตกลงผู้รับผิดชอบสำรองของแต่ละโมดูลก่อนเริ่ม milestone |

การแบ่งนี้เป็นเจ้าของหลัก ไม่ได้แยก frontend/backend แบบเด็ดขาด: คน A รับ API งานวิชาการที่จำเป็น ส่วนคน B ส่ง API ให้หน้าจอของคน A ใช้ได้ตั้งแต่ milestone นั้น

## แผนงานเป็นส่วน ๆ

| ช่วง | งานและเจ้าของหลัก | สิ่งที่ต้องส่งมอบ / เกณฑ์จบ | ขึ้นกับ |
|---|---|---|---|
| **สัปดาห์ 1–2: ขอบเขตและฐานระบบ** | ทั้งคู่: ยืนยัน use cases/role matrix/grading policy; คน A: user flows/wireframes และ acceptance criteria; คน B: โครง FastAPI, PostgreSQL migration strategy, API contract, ทดลอง runner และตรวจวิธีเชื่อม private Ollama | scope MVP ที่ตกลงแล้ว, ERD/schema ที่เทียบ requirements (รวม difficulty score), API contract, runner proof-of-concept ที่รับงาน/หยุด process ได้, รายการ decision ค้าง | เริ่มต้น |
| **สัปดาห์ 3–4: บัญชีและชั้นเรียน** | คน A: auth UI, role-aware navigation, หน้ารายวิชา/กลุ่มเรียน/roster; คน B: Google identity → `app_users`, `user_roles`, RBAC dependencies, APIs และ migrations | เฉพาะอีเมล MSU ผ่าน login; backend ผูกบัญชีกับ role และปฏิเสธผู้ไม่มีสิทธิ์; Admin/Teacher จัดกลุ่มเรียนและ roster ได้ | API contract, schema |
| **สัปดาห์ 5–6: คลังโจทย์และตั้งข้อสอบ** | คน A: สร้าง/แก้โจทย์และเวอร์ชัน รวม difficulty score; ตั้งข้อสอบ เลือกกลุ่ม/รายคน/โจทย์/คะแนน; คน B: CRUD APIs, validation, เผยแพร่โจทย์, สร้าง `exam_participants` และ `exam_problems` | อาจารย์จัดการโจทย์ ภาษา/runtime, approved libraries, test cases และตั้งข้อสอบ/ผู้สอบได้; Student ไม่ได้รับ hidden tests | บัญชี/ชั้นเรียน |
| **สัปดาห์ 7–9: ทำข้อสอบและรันโค้ด** | คน A: หน้าสอบและ editor/submission status; คน B: eligibility/open-close checks, submission attempts, Docker runner, การเก็บผลราย testcase; ทั้งคู่: ทบทวน threat model | ผู้มีสิทธิ์ส่งคำตอบได้; runner ทำงานใน container แยก; exact-output compare คง whitespace/newlines ตาม policy; ได้ verdict/metadata; hidden tests ไม่รั่ว; ไม่มีการสร้าง exam/CPU limit ใหม่โดยไม่อิง requirement | ข้อสอบ/ผู้เข้าสอบ, runner proof-of-concept |
| **สัปดาห์ 9–10: ตรวจคะแนนและประกาศผล** | คน A: หน้าผลสอบและ teacher review/publish; คน B: testcase scoring, บันทึก `submission_assessments`/`exam_problem_results`, private Ollama adapter และ failure state | required tests ทุกข้อได้ threshold อย่างน้อย 95% และ algorithm check ผ่านก่อนนับว่าผ่าน; คะแนนคำนวณแบบ deterministic; อาจารย์ตรวจทานก่อนประกาศ; Student เห็นเฉพาะผลของตนที่เผยแพร่แล้ว | submissions และผล runner; สัปดาห์ 9 เป็นช่วง handoff/integration |
| **สัปดาห์ 11–12: รวมระบบและส่งมอบ** | ทั้งคู่: ทดสอบเส้นทาง end-to-end, แก้ defect, audit/security pass, setup guide, demo และ deployment/backup checklist | สาธิตได้ตั้งแต่ login → ตั้งกลุ่ม/โจทย์/สอบ → ส่งโค้ด → ตรวจ → ตรวจทาน/ประกาศผล; มีคู่มือและ known limitations | ทุก milestone |

## ลำดับการพึ่งพา

```text
ยืนยันกติกาและ API
  → บัญชี/role + database foundation
    → รายวิชา/กลุ่มเรียน + คลังโจทย์
      → ตั้งข้อสอบ/ผู้มีสิทธิ์
        → ส่งโค้ด/runner/ผล testcase
          → คำนวณคะแนน/อาจารย์ตรวจ/ประกาศผล
            → hardening และ demo
```

เริ่มทดลอง Docker runner ตั้งแต่สัปดาห์ 1–2 เพราะเป็นความเสี่ยงทางเทคนิคสูง และ UI ของคน A สามารถพัฒนาโดยใช้ API contract/mock response ระหว่างที่ backend ยังทำงานอยู่

## ประเด็นที่ต้องตัดสินใจก่อนปิด milestone ที่เกี่ยวข้อง

1. **รายละเอียดสูตรคะแนน:** เกณฑ์ที่ตกลงแล้วคือ required testcase ทุกข้อผ่าน threshold 95% และ algorithm check ผ่าน; ให้ยืนยันสูตรรวม `testcase_score`, `quality_score`, `quality_points`, การปัดเศษ และสิทธิ์ override ก่อน implement
2. **ข้อสอบ:** จำนวนครั้ง/เงื่อนไข resubmit, การส่งหลังหมดเวลา, การใช้ room code, การเปิด review หลังสอบ
3. **รายชื่อผู้สอบ:** เพิ่มจากกลุ่มเรียนอัตโนมัติหรือ import CSV และวิธีจัดการผู้เรียนที่ถอนรายวิชา
4. **ภาษาและ sandbox:** ภาษา/runtime ใน MVP, policy เครือข่ายของ container, วิธีหยุดงานที่ค้าง และการเก็บ stdout/stderr; ห้ามสร้างข้อจำกัดเวลา/CPU ของการสอบขึ้นเอง ให้ยึด requirement และ config runner ที่ยืนยันแล้ว
5. **AI grading:** rubric/context ที่อนุมัติ, รูปแบบ output ที่ตรวจสอบได้ และสถานะเมื่อ private Ollama ใช้งานไม่ได้
6. **การประกาศผล:** ผู้สอนคนใดมีสิทธิ์เผยแพร่ และข้อมูล leaderboard แสดงกับใครบ้าง

อย่าตัดสินนโยบายเหล่านี้จาก schema เพียงอย่างเดียว; ยืนยันกับ proposal/เอกสารประเมินและผู้สอนก่อน implement

## ความเสี่ยงและวิธีลดความเสี่ยง

| ความเสี่ยง | วิธีรับมือในแผน |
|---|---|
| โค้ดนักศึกษาเป็น input ที่ไม่น่าเชื่อถือ | ทำ runner proof-of-concept ตั้งแต่ต้น; แยก container, จำกัดสิทธิ์/เครือข่าย, หยุด process ที่ค้างตาม policy ที่ยืนยัน และตรวจ image/config ก่อนรับงานจริง |
| hidden tests หลุด | ให้ backend ส่ง hidden tests ไป runner เท่านั้น; ส่งกลับเฉพาะผลที่กำหนด; ทบทวน API responses |
| schema ยังเป็น draft | ทำ migrations แทนการแก้ฐานข้อมูลมือ; review foreign keys/unique constraints กับ use cases ก่อนเริ่ม CRUD |
| กติกาคะแนนยังไม่ชัด | ล็อก grading policy ก่อนสัปดาห์ 10; สร้างตัวอย่างผลคำนวณและให้ผู้สอนยืนยัน |
| AI ประเมินไม่เสถียรหรือใช้งานไม่ได้ | ใช้ private Ollama; ส่งเฉพาะ approved context; validate output, เก็บ model/prompt/ผล assessment, ทำ retry/failure state และให้ teacher review ก่อน publish |
| งานสองคนรอ integration กัน | เขียน API contract ก่อน; mock/stub API; integration สั้น ๆ ทุกสัปดาห์ ไม่รอรวมปลายโครงการ |

## Definition of Done สำหรับแต่ละส่วน

- ตรงตาม acceptance criteria และ role permissions ที่ตกลง
- API request/response และ error states ถูกบันทึกในเอกสาร
- ข้อมูลที่บันทึกสอดคล้องกับ schema และ migration
- เส้นทางปกติ, validation failure และ permission failure ถูก walkthrough โดยอีกคน
- สำหรับ runner/grading: exact-output comparison ต้องไม่ trim whitespace/newlines; ทดลองเคส AC, WA, CE/runtime failure; required tests ต้องได้อย่างน้อย 95% และ algorithm check ผ่าน; validate ผล Ollama ก่อนคำนวณคะแนน; ทดสอบการจบงานค้างตาม policy ที่อนุมัติก่อนใช้จริง
- ไม่มี hidden test data หรือ secret หลุดไป client/log ที่ไม่เหมาะสม

## ไฟล์ภาพรวม

แผนภาพ SVG: [IPASS-IMPLEMENTATION-PLAN.svg](./IPASS-IMPLEMENTATION-PLAN.svg)
