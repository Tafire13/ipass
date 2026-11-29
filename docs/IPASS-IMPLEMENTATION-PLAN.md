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

## แบ่งงานสองคนให้ได้ทำทั้ง Frontend และ Backend

แบ่งตาม **ฟีเจอร์แบบ end-to-end (vertical slice)** ไม่แบ่งว่าใครเป็น frontend หรือ backend ประจำตัว แต่ละคนรับฟีเจอร์แล้วทำทั้งหน้าจอ/API/ฐานข้อมูลที่ฟีเจอร์นั้นต้องใช้ โดยจับคู่ตกลง API contract และ review กันก่อนรวมงาน

| ผู้รับผิดชอบ | ฟีเจอร์ที่ถือเป็นเจ้าของหลัก | ส่วนที่ต้องได้ลงมือทำ |
|---|---|---|
| **คน A — บัญชี/ชั้นเรียน และประสบการณ์ทำข้อสอบ** | Login/role-aware navigation; รายวิชา กลุ่มเรียน roster; หน้าเข้าสอบ/เขียนโค้ด/ดูสถานะ submission | Frontend: หน้าและ interaction ของฟีเจอร์; Backend: auth/RBAC หรือ API ของชั้นเรียนและ submission ตาม slice; migrations/queries ที่จำเป็น; เชื่อมและ debug ทั้งเส้นทาง |
| **คน B — คลังโจทย์/การตั้งสอบ และผลตรวจ** | คลังโจทย์/version/test cases; ตั้งสอบและกำหนดผู้เข้าสอบ; หน้าผลสอบ/feedback และ teacher review | Frontend: ฟอร์ม/หน้ารายการ/หน้าผล; Backend: API/validation ของโจทย์ การสอบและผลตรวจ; migrations/queries ที่จำเป็น; เชื่อมผล runner/Ollama ตาม contract |
| **ทั้งคู่ สลับกันตาม milestone** | Foundation, runner/grading, hardening และ UAT | ทำคู่ในส่วนเสี่ยงสูง; สลับให้คนที่ไม่ได้เป็นเจ้าของหลักทำ PR/review หรือ implement งานย่อยข้ามชั้น เพื่อให้ทั้งคู่ฝึกและเข้าใจ FE/BE จริง |

เจ้าของหลักเป็นผู้ประสาน slice ไม่ได้ผูกขาดชั้นเทคโนโลยี กำหนดขนาดงานให้แต่ละ milestone มีทั้งงาน UI และ API/ข้อมูลของทั้งสองคน และสลับบทบาท reviewer/ผู้ลงมือข้ามชั้นใน milestone ถัดไป

## แผนงานเป็นส่วน ๆ

| ช่วง | งานและเจ้าของหลัก | สิ่งที่ต้องส่งมอบ / เกณฑ์จบ | ขึ้นกับ |
|---|---|---|---|
| **สัปดาห์ 1–2: ขอบเขตและฐานระบบ** | ทั้งคู่: ยืนยัน use cases/role matrix/grading policy และ ERD/API contract; คน A: ทำต้นแบบหน้า login/ชั้นเรียนพร้อม API mock; คน B: ตั้งโครง FastAPI/migration แล้วทำหน้าสถานะระบบ/runner console แบบง่ายเพื่อฝึกครบสองชั้น | scope MVP ที่ตกลงแล้ว, ERD/schema ที่เทียบ requirements (รวม difficulty score), API contract, ทั้งสองคนส่งงานตัวอย่างที่มี UI และ backend, runner proof-of-concept ที่รับงาน/หยุด process ได้ | เริ่มต้น |
| **สัปดาห์ 3–4: บัญชีและชั้นเรียน** | คน A เป็นเจ้าของ slice บัญชี/ชั้นเรียน: UI login, role navigation, หน้ารายวิชาและ API รายวิชา/roster; คน B จับคู่ทำ identity/RBAC แล้วรับ slice ย่อยแบบ full-stack (เช่น จัดการ roster หรือหน้า admin/endpoint) สลับกัน review/implement ข้ามชั้น | เฉพาะอีเมล MSU ผ่าน login; backend ผูกบัญชีกับ role และปฏิเสธผู้ไม่มีสิทธิ์; Admin/Teacher จัดกลุ่มเรียนและ roster ได้; ทั้งคู่แก้ frontend และ backend ใน slice ที่รับผิดชอบ | API contract, schema |
| **สัปดาห์ 5–6: คลังโจทย์และตั้งข้อสอบ** | คน A ถือ slice จัดการโจทย์ (หน้า CRUD + API/version/test cases); คน B ถือ slice ตั้งสอบ/ผู้เข้าสอบ (หน้าตั้งค่า + API/validation/participant records); สลับกันทำงานข้ามชั้นและ review | อาจารย์จัดการโจทย์ ภาษา/runtime, approved libraries, test cases และตั้งข้อสอบ/ผู้สอบได้; Student ไม่ได้รับ hidden tests; ทั้งสอง slice ใช้งานผ่าน UI ถึงฐานข้อมูล | บัญชี/ชั้นเรียน |
| **สัปดาห์ 7–9: ทำข้อสอบและรันโค้ด** | คน A ถือ slice ประสบการณ์ทำข้อสอบ (หน้าโจทย์/editor/status + eligibility/submission API); คน B ถือ slice runner (queue/orchestration API + Docker runner + ผลราย testcase) และเพิ่ม UI ติดตามสถานะ/diagnostics; ทั้งคู่ทบทวน threat model | ผู้มีสิทธิ์ส่งคำตอบได้; runner ทำงานใน container แยก; exact-output compare คง whitespace/newlines ตาม policy; ได้ verdict/metadata; hidden tests ไม่รั่ว; ไม่มีการสร้าง exam/CPU limit ใหม่โดยไม่อิง requirement | ข้อสอบ/ผู้เข้าสอบ, runner proof-of-concept |
| **สัปดาห์ 9–10: ตรวจคะแนนและประกาศผล** | คน A ถือ slice หน้าผลสอบ/teacher review/publish พร้อม API review workflow; คน B ถือ slice scoring/private Ollama พร้อม UI feedback/status; สลับกัน review และแก้ integration ข้าม frontend/backend | required tests ทุกข้อได้ threshold อย่างน้อย 95% และ algorithm check ผ่านก่อนนับว่าผ่าน; คะแนนคำนวณแบบ deterministic; อาจารย์ตรวจทานก่อนประกาศ; Student เห็นเฉพาะผลของตนที่เผยแพร่แล้ว | submissions และผล runner; สัปดาห์ 9 เป็นช่วง handoff/integration |
| **สัปดาห์ 11–12: รวมระบบและส่งมอบ** | ทั้งคู่สลับกันเป็นผู้ implement/reviewer ในเส้นทาง end-to-end; แบ่ง defect ตามฟีเจอร์ ไม่แบ่งตามชั้น; ร่วมทำ audit/security pass, setup guide, demo และ deployment/backup checklist | สาธิตได้ตั้งแต่ login → ตั้งกลุ่ม/โจทย์/สอบ → ส่งโค้ด → ตรวจ → ตรวจทาน/ประกาศผล; มีคู่มือและ known limitations; ทั้งคู่สามารถอธิบายและแก้ทั้ง frontend/backend ของระบบที่ส่งมอบ | ทุก milestone |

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
