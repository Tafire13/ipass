# DFD ระบบ IPASS ตามโครงสร้างฐานข้อมูลฉบับปัจจุบัน

เอกสารนี้จัดทำขึ้นให้สอดคล้องกับโครงสร้างฐานข้อมูลและ ER Diagram ฉบับปัจจุบันของระบบ **IPASS** (`schema.sql` จำนวน **15 ตาราง** หรือ **12 Entities + 19 Relationships** ใน ERDPlus) โดย Data Store ใน DFD เป็นกลุ่มเชิงตรรกะที่จับคู่ตรงกับตารางในฐานข้อมูลทั้งหมดโดยไม่มีตารางตกหล่น

## ขอบเขตและสัญลักษณ์

- **External Entity**: ผู้ดูแลระบบสูงสุด (`Super Admin`), อาจารย์ผู้สอน (`Instructor`), นิสิต/ผู้สอบ (`Student`), `Google Identity Provider`, `Docker Sandbox Runner` และ `AI Evaluation Service (Ollama/DeepSeek)`
- **Process**: ขั้นตอนประมวลผลของระบบ ใช้หมายเลขเดียวกันเมื่อแตกย่อยข้ามระดับ
- **Data Store**: กลุ่มข้อมูลที่แมปไปยังตารางทั้ง 15 ตารางในฐานข้อมูล ใช้สัญลักษณ์ Data Store (`shape: datastore`)
- **Data Flow**: ข้อมูลที่รับ ส่ง หรือบันทึก (ชื่อเส้นระบุตัวข้อมูลที่ไหล ไม่ใช่ชื่อกิจกรรม)
- Level 0 แสดง Process 0 หนึ่งรายการ ไม่มี Data Store; Level 1 แตก Process 0 เป็น 5 กระบวนการหลัก; Level 2 แตกย่อยทีละกระบวนการพร้อมระบุเส้นข้อมูลที่เชื่อมกับ process ย่อยอื่น

## การจับคู่ Process กับตารางในฐานข้อมูล (15 ตาราง)

| Process | หน้าที่หลัก | Data Store และตารางที่อ่าน/บันทึก |
|---|---|---|
| 1.0 จัดการบัญชีและบทบาท | สมัครสมาชิก เข้าสู่ระบบด้วยรหัสผ่านหรือ Google SSO (`@msu.ac.th`) ตรวจสอบสถานะ และจัดการบทบาท | D1: `users`, `roles` |
| 2.0 จัดการคลังโจทย์และสภาพแวดล้อม | Super Admin จัดการภาษา/Runtime; Instructor สร้างโจทย์ กำหนดภาษา กฎ Library โค้ดเฉลย และชุดทดสอบ Public/Hidden | D1: `users`; D3: `problems`, `problem_languages`, `problem_libraries`, `test_cases`; D4: `languages` |
| 3.0 จัดการรายวิชา รอบสอบ และสิทธิ์เข้าสอบ | สร้างรายวิชา เพิ่มสมาชิกเข้าวิชา สร้างรอบสอบ จัดชุดโจทย์ ตั้ง Whitelist และกดอนุมัติเผยแพร่ (`is_approved`) | D1: `users`; D2: `courses`, `user_courses`; D3: `problems`, `problem_languages`; D4: `languages`; D5: `exams`, `exam_problems`, `exam_whitelists` |
| 4.0 ดำเนินการสอบและรันคำตอบ | ตรวจสิทธิ์ (สังกัดรายวิชา + `is_approved` + Whitelist/Room Code) แสดงโจทย์และ Public Test Cases รับคำตอบ ส่งรัน Docker Sandbox และบันทึกผลรายเคส | D1: `users`; D2: `courses`, `user_courses`; D3: `problems`, `test_cases`, `problem_libraries`; D4: `languages`; D5: `exams`, `exam_problems`, `exam_whitelists`; D6: `submissions`, `submission_test_results` |
| 5.0 ประเมินผลเชิงลึกและประกาศผล | รวมผลรัน Exact Match ส่งประเมิน Semantic/Logic/Library ผ่าน DeepSeek LLM คำนวณคะแนนสุทธิ แสดง Leaderboard และส่งออกคะแนน | D3: `problems`, `test_cases`; D5: `exams`, `exam_problems`; D6: `submissions`, `submission_test_results`; D7: `evaluation_results` |

---

## 1. Context Diagram (DFD Level 0)

```mermaid
flowchart LR
    A[Super Admin]
    T[Instructor]
    S[Student]
    G[Google Identity Provider]
    R[Docker Sandbox Runner]
    L[AI Evaluation Service]
    P0(0 IPASS)

    A -->|ข้อมูลเข้าสู่ระบบ คำสั่งจัดการบทบาท/สถานะบัญชี และตั้งค่าภาษา| P0
    P0 -->|ผลเข้าสู่ระบบ สถานะบัญชี และสถานะทรัพยากรระบบ| A
    T -->|ข้อมูลเข้าสู่ระบบ รายวิชา สมาชิก โจทย์ รอบสอบ และคำสั่งอนุมัติ| P0
    P0 -->|สถานะรายวิชา โจทย์ รอบสอบ สถิติ และรายงานคะแนน| T
    S -->|ข้อมูลลงทะเบียน/เข้าสู่ระบบ คำขอเข้าสอบ และซอร์สโค้ด| P0
    P0 -->|ผลเข้าสู่ระบบ โจทย์ที่เปิดเผย ผลตรวจ AI Feedback และอันดับคะแนน| S

    P0 -->|คำขอยืนยันตัวตน OAuth 2.0| G
    G -->|ข้อมูลยืนยันตัวตน Google @msu.ac.th| P0
    P0 -->|ซอร์สโค้ด ภาษา ข้อจำกัดเวลา/RAM และชุดทดสอบ| R
    R -->|ผล compile/run output เวลา หน่วยความจำ และสถานะรายเคส| P0
    P0 -->|ซอร์สโค้ด โค้ดเฉลย กฎ Library และเกณฑ์ Semantic| L
    L -->|ค่า Semantic/Logic Similarity คะแนนคุณภาพ และ AI Feedback| P0
```

---

## 2. DFD Level 1

Level 1 แตก Process 0 เป็น 5 กระบวนการหลัก ใช้ Data Store `D1`–`D7` ครอบคลุมครบทั้ง 15 ตาราง

```mermaid
flowchart LR
    A[Super Admin]
    T[Instructor]
    S[Student]
    G[Google Identity Provider]
    R[Docker Sandbox Runner]
    L[AI Evaluation Service]

    P1(1.0 จัดการบัญชีและบทบาท)
    P2(2.0 จัดการคลังโจทย์และสภาพแวดล้อม)
    P3(3.0 จัดการรายวิชา รอบสอบ และสิทธิ์เข้าสอบ)
    P4(4.0 ดำเนินการสอบและรันคำตอบ)
    P5(5.0 ประเมินผลเชิงลึกและประกาศผล)

    D1@{ shape: datastore, label: "D1 บัญชีผู้ใช้และบทบาท" }
    D2@{ shape: datastore, label: "D2 รายวิชาและสมาชิก" }
    D3@{ shape: datastore, label: "D3 คลังโจทย์และชุดทดสอบ" }
    D4@{ shape: datastore, label: "D4 ภาษาที่ระบบรองรับ" }
    D5@{ shape: datastore, label: "D5 รอบสอบ โจทย์สอบ และ Whitelist" }
    D6@{ shape: datastore, label: "D6 คำตอบและผลทดสอบรายเคส" }
    D7@{ shape: datastore, label: "D7 ผลประเมิน AI และคะแนนสุทธิ" }

    A -->|ข้อมูลเข้าสู่ระบบและคำสั่งจัดการบทบาท/ระงับบัญชี| P1
    T -->|ข้อมูลเข้าสู่ระบบ| P1
    S -->|ข้อมูลสมัครสมาชิกและเข้าสู่ระบบ| P1
    P1 -->|คำขอ OAuth| G
    G -->|ข้อมูลยืนยันตัวตน| P1
    P1 -->|บัญชี บทบาท และเวลาล็อกอินล่าสุด| D1
    D1 -->|ข้อมูลบัญชี สถานะ และบทบาทปัจจุบัน| P1
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| A
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| S

    A -->|ข้อมูลภาษาและเวอร์ชันที่เปิดใช้| P2
    P2 -->|สถานะภาษาที่รองรับ| A
    T -->|ข้อมูลโจทย์ โค้ดเฉลย กฎ Library และ Test Cases| P2
    D1 -->|ข้อมูลอาจารย์ผู้สร้างโจทย์| P2
    D4 -->|รายการภาษาที่เปิดใช้งาน| P2
    P2 -->|โจทย์ ภาษาอนุญาต กฎ Library และ Test Cases| D3
    D3 -->|ข้อมูลคลังโจทย์ปัจจุบัน| P2
    P2 -->|ข้อมูลภาษาที่เพิ่มหรือแก้ไข| D4
    P2 -->|รายละเอียดและสถานะโจทย์| T

    T -->|ข้อมูลรายวิชา สมาชิก รอบสอบ ชุดโจทย์ Whitelist และคำสั่งอนุมัติ| P3
    D1 -->|บัญชีผู้เรียนและอาจารย์| P3
    D3 -->|โจทย์ในคลังที่เลือกได้| P3
    D4 -->|ภาษาที่รองรับของโจทย์| P3
    P3 -->|ข้อมูลรายวิชาและรายชื่อสมาชิก| D2
    D2 -->|ข้อมูลรายวิชาและสมาชิกปัจจุบัน| P3
    P3 -->|รอบสอบ สถานะอนุมัติ ชุดโจทย์ และ Whitelist| D5
    D5 -->|ข้อมูลรอบสอบและสิทธิ์ปัจจุบัน| P3
    P3 -->|สถานะรายวิชา รอบสอบ และการอนุมัติ| T

    S -->|คำขอเข้าสอบ รหัสห้องสอบ และซอร์สโค้ด| P4
    D1 -->|บัญชีและสถานะผู้สอบ| P4
    D2 -->|สิทธิ์การสังกัดรายวิชาของนิสิต| P4
    D3 -->|โจทย์ Public/Hidden Test Cases และข้อจำกัดรัน| P4
    D4 -->|รหัสภาษาและเวอร์ชันสำหรับ Sandbox| P4
    D5 -->|รอบสอบที่อนุมัติแล้ว ชุดโจทย์ และ Whitelist| P4
    P4 -->|ข้อมูลการส่งคำตอบและผลรันราย Test Case| D6
    D6 -->|ประวัติการส่งและเลข Attempt ล่าสุด| P4
    P4 -->|ซอร์สโค้ด ภาษา และชุดทดสอบ| R
    R -->|ผล compile/run output เวลา และหน่วยความจำ| P4
    P4 -->|โจทย์ที่เปิดเผย ผล Dry Run และสถานะการส่ง| S

    T -->|คำสั่งดูสถิติ ตรวจทาน หรือส่งออกคะแนน| P5
    D3 -->|โจทย์ โค้ดเฉลย กฎ Library และเกณฑ์ Semantic| P5
    D5 -->|คะแนนเต็มรอบสอบ และนโยบาย Review/Leaderboard| P5
    D6 -->|ซอร์สโค้ดและผลทดสอบรายเคส| P5
    P5 -->|ซอร์สโค้ด โค้ดเฉลย และเกณฑ์ประเมิน| L
    L -->|Semantic/Logic Similarity คะแนนคุณภาพ และ AI Feedback| P5
    P5 -->|ผลประเมิน AI คะแนนสุทธิ และคำแนะนำ| D7
    D7 -->|คะแนนและผลประเมินที่บันทึกไว้| P5
    P5 -->|สถิติ ผลวิเคราะห์ AI และไฟล์คะแนน| T
    P5 -->|คะแนน อันดับ Leaderboard และ AI Feedback| S
```

---

## 3. DFD Level 2

### Process 1.0 — จัดการบัญชีและบทบาท

#### Process 1.1 — รับข้อมูลลงทะเบียนและเข้าสู่ระบบ
```mermaid
flowchart LR
    A[Super Admin]
    T[Instructor]
    S[Student]
    G[Google Identity Provider]
    P11(1.1 รับข้อมูลลงทะเบียนและเข้าสู่ระบบ)

    A -->|อีเมล/รหัสผ่านหรือคำขอ Google| P11
    T -->|อีเมล/รหัสผ่านหรือคำขอ Google| P11
    S -->|ข้อมูลสมัครสมาชิก อีเมล/รหัสผ่าน หรือคำขอ Google| P11
    P11 -->|คำขอ OAuth 2.0| G
    G -->|ข้อมูลยืนยันตัวตน Google @msu.ac.th| P11
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 1.2**: ข้อมูลสมัครสมาชิก ข้อมูลล็อกอิน หรือ Google `sub`

#### Process 1.2 — ยืนยันตัวตน ตรวจสอบโดเมน และอัปเดตบัญชี
```mermaid
flowchart LR
    D1@{ shape: datastore, label: "D1 users และ roles" }
    D5@{ shape: datastore, label: "D5 exam_whitelists" }
    P12(1.2 ยืนยันตัวตนและอัปเดตบัญชี)

    D1 -->|ข้อมูลบัญชี รหัสผ่านแฮช และสถานะ ACTIVE/SUSPENDED| P12
    P12 -->|บัญชีใหม่และเวลาเข้าสู่ระบบล่าสุด| D1
    P12 -->|การผูก student_id เข้ากับอีเมลใน Whitelist| D5
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 1.1**: ข้อมูลสมัครสมาชิก ข้อมูลล็อกอิน หรือ Google `sub`
- **ส่งให้ 1.3**: บัญชีที่ผ่านการยืนยันตัวตนแล้ว

#### Process 1.3 — ตรวจสอบและจัดการบทบาทผู้ใช้งาน
```mermaid
flowchart LR
    D1@{ shape: datastore, label: "D1 users และ roles" }
    A[Super Admin]
    T[Instructor]
    S[Student]
    P13(1.3 ตรวจสอบและจัดการบทบาท)

    D1 -->|บทบาทที่ผูกกับบัญชีผู้ใช้| P13
    A -->|คำสั่งเปลี่ยนบทบาทหรือระงับ/ปลดระงับบัญชี| P13
    P13 -->|บทบาทและสถานะบัญชีที่ปรับปรุงแล้ว| D1
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์ใช้งาน| A
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์ใช้งาน| T
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์ใช้งาน| S
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 1.2**: บัญชีที่ผ่านการยืนยันตัวตนแล้ว

---

### Process 2.0 — จัดการคลังโจทย์และสภาพแวดล้อม

#### Process 2.1 — สร้างและแก้ไขข้อมูลโจทย์
```mermaid
flowchart LR
    T[Instructor]
    D1@{ shape: datastore, label: "D1 users" }
    D3@{ shape: datastore, label: "D3 problems" }
    P21(2.1 สร้างและแก้ไขข้อมูลโจทย์)

    T -->|รายละเอียดโจทย์ ข้อจำกัดเวลา/RAM โค้ดเฉลย และเกณฑ์ Semantic| P21
    D1 -->|ข้อมูลอาจารย์ผู้สร้างโจทย์| P21
    P21 -->|ข้อมูลโจทย์และโค้ดเฉลยต้นแบบ| D3
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

#### Process 2.2 — กำหนดภาษาโปรแกรมและกฎ Library
```mermaid
flowchart LR
    A[Super Admin]
    T[Instructor]
    D3@{ shape: datastore, label: "D3 problems, problem_languages, problem_libraries" }
    D4@{ shape: datastore, label: "D4 languages" }
    P22(2.2 กำหนดภาษาโปรแกรมและกฎ Library)

    A -->|ข้อมูลภาษา เวอร์ชัน และสถานะเปิดใช้| P22
    T -->|ภาษาเฉลย ภาษาที่อนุญาต และกฎ ALLOWED/FORBIDDEN Library| P22
    D3 -->|ข้อมูลโจทย์ปัจจุบัน| P22
    D4 -->|รายการภาษาที่เปิดใช้งาน| P22
    P22 -->|ภาษาที่อนุญาตและกฎ Library ของโจทย์| D3
    P22 -->|ข้อมูลภาษาที่เพิ่มหรือแก้ไข| D4
    P22 -->|สถานะการตั้งค่าภาษา| A
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

#### Process 2.3 — จัดการชุดข้อมูลทดสอบ (Public / Hidden Test Cases)
```mermaid
flowchart LR
    T[Instructor]
    D3@{ shape: datastore, label: "D3 problems และ test_cases" }
    P23(2.3 จัดการชุดข้อมูลทดสอบ)

    D3 -->|ข้อมูลโจทย์ปัจจุบัน| P23
    T -->|ข้อมูล input_data, expected_output, is_public และ score_weight| P23
    P23 -->|ชุดทดสอบ Public และ Hidden ที่บันทึก| D3
    P23 -->|รายละเอียดและสถานะความพร้อมของโจทย์| T
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

---

### Process 3.0 — จัดการรายวิชา รอบสอบ และสิทธิ์เข้าสอบ

#### Process 3.1 — จัดการรายวิชาและสมาชิกในรายวิชา
```mermaid
flowchart LR
    T[Instructor]
    D1@{ shape: datastore, label: "D1 users" }
    D2@{ shape: datastore, label: "D2 courses และ user_courses" }
    P31(3.1 จัดการรายวิชาและสมาชิก)

    T -->|รหัสวิชา ชื่อวิชา ภาคเรียน และรายชื่อนิสิตที่เพิ่ม/ลบ| P31
    D1 -->|ข้อมูลบัญชีนิสิตและอาจารย์| P31
    P31 -->|ข้อมูลรายวิชาและรายชื่อสมาชิก| D2
    D2 -->|รายการรายวิชาและสมาชิกปัจจุบัน| P31
    P31 -->|สถานะรายวิชาและรายชื่อผู้เรียน| T
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 3.2**: รหัสรายวิชาสำหรับสร้างรอบสอบ

#### Process 3.2 — สร้างรอบสอบและจัดชุดโจทย์ลงรอบสอบ
```mermaid
flowchart LR
    T[Instructor]
    D3@{ shape: datastore, label: "D3 problems และ problem_languages" }
    D4@{ shape: datastore, label: "D4 languages" }
    P32(3.2 สร้างรอบสอบและจัดชุดโจทย์)

    T -->|ชื่อรอบสอบ เวลาเปิด-ปิด รหัสห้อง โจทย์ที่เลือก คะแนน และลำดับข้อ| P32
    D3 -->|โจทย์ในคลังและภาษาที่รองรับ| P32
    D4 -->|ข้อมูลภาษาที่เปิดใช้| P32
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 3.1**: รหัสรายวิชาสำหรับสร้างรอบสอบ
- **ส่งให้ 3.4**: ข้อมูลรอบสอบและรายการโจทย์สอบ

#### Process 3.3 — กำหนดรายชื่อผู้มีสิทธิ์สอบเฉพาะบุคคล (Whitelist)
```mermaid
flowchart LR
    T[Instructor]
    D1@{ shape: datastore, label: "D1 users" }
    P33(3.3 กำหนดรายชื่อ Whitelist)

    T -->|อีเมลนิสิตที่มีสิทธิ์สอบกรณีรอบสอบแบบปิด| P33
    D1 -->|บัญชีนิสิตที่ตรงกับอีเมล| P33
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 3.4**: รายชื่อผู้มีสิทธิ์สอบเฉพาะบุคคล

#### Process 3.4 — บันทึกและอนุมัติเผยแพร่รอบสอบ (`is_approved`)
```mermaid
flowchart LR
    T[Instructor]
    D5@{ shape: datastore, label: "D5 exams, exam_problems, exam_whitelists" }
    P34(3.4 บันทึกและอนุมัติรอบสอบ)

    T -->|คำสั่งอนุมัติเผยแพร่รอบสอบ หรือปรับเวลาสอบ| P34
    P34 -->|ข้อมูลรอบสอบ ชุดโจทย์ Whitelist และสถานะ is_approved| D5
    D5 -->|ข้อมูลรอบสอบปัจจุบัน| P34
    P34 -->|สถานะรอบสอบและการเผยแพร่| T
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 3.2**: ข้อมูลรอบสอบและรายการโจทย์สอบ
- **รับจาก 3.3**: รายชื่อผู้มีสิทธิ์สอบเฉพาะบุคคล

---

### Process 4.0 — ดำเนินการสอบและรันคำตอบ

#### Process 4.1 — ตรวจสอบสิทธิ์การเข้าถึงรายวิชาและรอบสอบ
```mermaid
flowchart LR
    S[Student]
    D1@{ shape: datastore, label: "D1 users" }
    D2@{ shape: datastore, label: "D2 user_courses" }
    D5@{ shape: datastore, label: "D5 exams และ exam_whitelists" }
    P41(4.1 ตรวจสิทธิ์เข้าถึงรอบสอบ)

    S -->|คำขอเข้าสอบและ room_code ถ้ามี| P41
    D1 -->|สถานะบัญชีผู้สอบ| P41
    D2 -->|สิทธิ์การสังกัดรายวิชา| P41
    D5 -->|สถานะ is_approved ช่วงเวลาสอบ รหัสห้อง และ Whitelist| P41
    P41 -->|ผลการตรวจสอบสิทธิ์เข้าสอบ| S
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 4.2**: รอบสอบที่ผู้สอบมีสิทธิ์เข้าถึง

#### Process 4.2 — แสดงโจทย์และชุดทดสอบแบบเปิดเผย (Public)
```mermaid
flowchart LR
    S[Student]
    D3@{ shape: datastore, label: "D3 problems, test_cases, problem_libraries" }
    D4@{ shape: datastore, label: "D4 languages" }
    D5@{ shape: datastore, label: "D5 exam_problems" }
    P42(4.2 แสดงโจทย์และ Public Test Cases)

    D5 -->|รายการโจทย์ในรอบสอบ คะแนน และลำดับ| P42
    D3 -->|รายละเอียดโจทย์ กฎ Library และเฉพาะ Public Test Cases| P42
    D4 -->|ภาษาที่อนุญาตให้เลือกเขียน| P42
    P42 -->|หน้าจอโจทย์ ตัวเลือกภาษา และตัวอย่าง Test Cases| S
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 4.1**: รอบสอบที่ผู้สอบมีสิทธิ์เข้าถึง

#### Process 4.3 — รับและบันทึกคำตอบเข้าคิวประมวลผล
```mermaid
flowchart LR
    S[Student]
    D6@{ shape: datastore, label: "D6 submissions" }
    P43(4.3 รับและบันทึกคำตอบ)

    S -->|ซอร์สโค้ด ภาษาที่เลือก และคำสั่ง Run Code หรือ Submit| P43
    D6 -->|เลข Attempt ล่าสุดของนิสิตในข้อนี้| P43
    P43 -->|รายการ submission สถานะ PENDING| D6
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 4.4**: ซอร์สโค้ด ภาษา และประเภทคำสั่ง (Dry Run / Submit)

#### Process 4.4 — ส่งรันใน Docker Sandbox และบันทึกผลราย Test Case
```mermaid
flowchart LR
    S[Student]
    R[Docker Sandbox Runner]
    D3@{ shape: datastore, label: "D3 problems และ test_cases" }
    D4@{ shape: datastore, label: "D4 languages" }
    D6@{ shape: datastore, label: "D6 submissions และ submission_test_results" }
    P44(4.4 ส่งรัน Docker Sandbox และบันทึกผล)

    D3 -->|Public/Hidden Test Cases และ Time/Memory Limit| P44
    D4 -->|รหัสภาษาและเวอร์ชัน Container| P44
    P44 -->|ซอร์สโค้ด ภาษา ข้อจำกัดรัน และชุดทดสอบ| R
    R -->|actual_output, runtime_ms, memory_kb และสถานะ AC/WA/RE/CE/TLE| P44
    P44 -->|ผลรันรวมและผลตรวจราย Test Case| D6
    P44 -->|ผล Dry Run หรือสถานะการส่งเบื้องต้น| S
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 4.3**: ซอร์สโค้ด ภาษา และประเภทคำสั่ง (Dry Run / Submit)

---

### Process 5.0 — ประเมินผลเชิงลึกและประกาศผล

#### Process 5.1 — รวบรวมผล Exact Match และเตรียมข้อมูลประเมิน
```mermaid
flowchart LR
    D3@{ shape: datastore, label: "D3 problems และ test_cases" }
    D6@{ shape: datastore, label: "D6 submissions และ submission_test_results" }
    P51(5.1 รวบรวมผลทดสอบ Exact Match)

    D6 -->|ซอร์สโค้ด actual_output และผลผ่านรายเคส| P51
    D3 -->|expected_output น้ำหนักคะแนน และเกณฑ์โจทย์| P51
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **ส่งให้ 5.2**: ซอร์สโค้ดและผลลัพธ์ที่ต้องประเมินเชิงลึกด้วย AI
- **ส่งให้ 5.3**: ผลคะแนนจากด่าน Exact Match

#### Process 5.2 — ประเมิน Semantic, Logic, Library และคุณภาพโค้ดด้วย AI
```mermaid
flowchart LR
    L[AI Evaluation Service]
    D3@{ shape: datastore, label: "D3 problems และ problem_libraries" }
    P52(5.2 ประเมินเชิงลึกด้วย DeepSeek LLM)

    D3 -->|statement, reference_solution, semantic_threshold และกฎ Library| P52
    P52 -->|ซอร์สโค้ด โค้ดเฉลย กฎ Library และผลลัพธ์จริง| L
    L -->|semantic_similarity, library_compliant, logic_similarity, code_quality_score และ ai_feedback| P52
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 5.1**: ซอร์สโค้ดและผลลัพธ์ที่ต้องประเมินเชิงลึกด้วย AI
- **ส่งให้ 5.3**: ผลประเมินเชิงลึกจาก AI

#### Process 5.3 — คำนวณและบันทึกคะแนนสุทธิ
```mermaid
flowchart LR
    D5@{ shape: datastore, label: "D5 exams และ exam_problems" }
    D7@{ shape: datastore, label: "D7 evaluation_results" }
    P53(5.3 คำนวณและบันทึกคะแนนสุทธิ)

    D5 -->|assigned_score คะแนนเต็มเฉพาะรอบสอบ| P53
    P53 -->|evaluation_method คะแนนสุทธิ และ ai_feedback| D7
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 5.1**: ผลคะแนนจากด่าน Exact Match
- **รับจาก 5.2**: ผลประเมินเชิงลึกจาก AI
- **ส่งให้ 5.4**: ผลคะแนนที่พร้อมแสดงผล

#### Process 5.4 — แสดงผลสอบ Leaderboard ทบทวนผล และส่งออกคะแนน
```mermaid
flowchart LR
    T[Instructor]
    S[Student]
    D5@{ shape: datastore, label: "D5 exams" }
    D7@{ shape: datastore, label: "D7 evaluation_results" }
    P54(5.4 แสดงผล Leaderboard และส่งออกคะแนน)

    D5 -->|นโยบาย allow_review และ leaderboard_enabled| P54
    D7 -->|คะแนนสุทธิและ ai_feedback ที่บันทึกไว้| P54
    T -->|คำขอดูสถิติหรือส่งออกคะแนน Excel/Sheets| P54
    P54 -->|สถิติรายข้อ ผลวิเคราะห์ AI และไฟล์คะแนน| T
    P54 -->|คะแนน อันดับ Leaderboard และ ai_feedback ย้อนหลัง| S
```
**ข้อมูลที่เชื่อมกับ process ย่อยอื่น**
- **รับจาก 5.3**: ผลคะแนนที่พร้อมแสดงผล

---

## 4. Data Dictionary ระดับ DFD

### 4.1 Data Store (จับคู่ครบทั้ง 15 ตาราง)

| Data Store | ตารางใน `schema.sql` | ข้อมูลหลัก |
|---|---|---|
| D1 บัญชีผู้ใช้และบทบาท | `users`, `roles` | รหัสผู้ใช้ รหัสนิสิต อีเมล `@msu.ac.th` รหัสผ่านแฮช `google_sub` สถานะ และบทบาท |
| D2 รายวิชาและสมาชิก | `courses`, `user_courses` | รหัสวิชา ชื่อวิชา ภาคการศึกษา อาจารย์ผู้สร้าง และรายชื่อนิสิตที่สังกัดในรายวิชา |
| D3 คลังโจทย์และชุดทดสอบ | `problems`, `problem_languages`, `problem_libraries`, `test_cases` | เนื้อหาโจทย์ ข้อจำกัดเวลา/RAM โค้ดเฉลย เกณฑ์ Semantic ภาษาที่อนุญาต กฎ Library และ Public/Hidden Test Cases |
| D4 ภาษาที่ระบบรองรับ | `languages` | รหัสภาษา ชื่อแสดงผล เวอร์ชัน และสถานะเปิดใช้งาน |
| D5 รอบสอบและสิทธิ์เข้าสอบ | `exams`, `exam_problems`, `exam_whitelists` | รายละเอียดรอบสอบ `is_approved` `is_public` `room_code` ช่วงเวลา โจทย์ในรอบสอบ คะแนนเต็ม และ Whitelist |
| D6 คำตอบและผลทดสอบรายเคส | `submissions`, `submission_test_results` | ซอร์สโค้ด เลข Attempt สถานะรัน ผลลัพธ์จริงรายเคส เวลา และหน่วยความจำ |
| D7 ผลประเมิน AI และคะแนนสุทธิ | `evaluation_results` | วิธีประเมิน `semantic_similarity` `library_compliant` `logic_similarity` `code_quality_score` `final_score` และ `ai_feedback` |

### 4.2 External Entity

| Entity | บทบาทและข้อมูลที่แลกเปลี่ยน |
|---|---|
| Super Admin | จัดการบทบาท/สถานะบัญชีผู้ใช้ทั้งหมด ตั้งค่าภาษาที่ระบบรองรับ และดูสถานะทรัพยากร |
| Instructor | สร้างรายวิชา เพิ่มสมาชิก สร้างโจทย์/Test Cases สร้างและอนุมัติรอบสอบ ดูสถิติ และส่งออกคะแนน |
| Student | สมัครสมาชิก/เข้าสู่ระบบ เข้าสอบ ทดสอบรันโค้ด ส่งคำตอบ ดูอันดับคะแนน และอ่าน `ai_feedback` |
| Google Identity Provider | ยืนยันตัวตนผ่าน Google OAuth 2.0 สำหรับโดเมน `@msu.ac.th` |
| Docker Sandbox Runner | รับซอร์สโค้ดและ Test Cases ไปคอมไพล์/รันแบบแยกส่วนพร้อมจำกัดเวลาและหน่วยความจำ |
| AI Evaluation Service | ประเมินความเหมือนเชิงความหมาย ตรรกะ กฎ Library คุณภาพโค้ด และสร้างคำแนะนำผ่าน Ollama/DeepSeek |

---

## 5. จุดที่อัปเดตให้ตรงกับโครงสร้างปัจจุบัน

- **เพิ่มระบบรายวิชา (`courses` และ `user_courses`):** เพิ่ม Data Store `D2` และ Process ย่อย `3.1` เพื่อรองรับการจัดการเรียนการสอนแบบ Course-Centric โดยนิสิตต้องมีชื่ออยู่ใน `user_courses` ของรายวิชานั้นจึงจะมองเห็นรอบสอบ
- **เพิ่มระบบอนุมัติรอบสอบ (`exams.is_approved`):** อัปเดต Process `3.4` และ `4.1` ให้ตรวจสอบค่า `is_approved = TRUE` ก่อนเปิดให้นิสิตเข้าถึงรอบสอบ
- **อัปเดตชื่อฟิลด์และบทบาทให้ตรง `schema.sql`:** ใช้บทบาท `SUPER_ADMIN`, `INSTRUCTOR`, `STUDENT` และใช้ฟิลด์ `time_limit_sec` / `memory_limit_mb` รวมถึงรองรับการทดสอบรันโค้ดก่อนส่งจริง (Dry Run) และคิวประมวลผลแบบ Asynchronous (`PENDING`)