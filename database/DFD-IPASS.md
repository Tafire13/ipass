# DFD ระบบ IPASS ตาม ERD ฉบับใหม่

เอกสารนี้ปรับจาก ERDPlus ไฟล์ `ipass-real (4).erdplus` ที่ผู้ใช้แนบเมื่อ 8 ธันวาคม 2026 โดยใช้ชื่อ entity และความสัมพันธ์ใน ERD เป็นแหล่งอ้างอิง Data Store ใน DFD เป็นกลุ่มเชิงตรรกะของ entity ที่มีอยู่ใน ERD ไม่ได้เพิ่มตารางใหม่

## ขอบเขตและสัญลักษณ์

- **External Entity**: ผู้ดูแลระบบ (Admin), ผู้สอน (Teacher), ผู้เรียน (Student), Google Identity Provider, Docker Code Runner และ AI Evaluation Service
- **Process**: ขั้นตอนประมวลผลของระบบ ใช้หมายเลขเดียวกันเมื่อลงรายละเอียดข้ามระดับ
- **Data Store**: กลุ่มข้อมูลที่แมปไปยัง entity ใน ERD ฉบับใหม่ ใช้สัญลักษณ์ Data Store แบบเส้นขนาน/สี่เหลี่ยมเปิดตามสไลด์ (`shape: datastore`) ไม่ใช้สัญลักษณ์ฐานข้อมูลทรงกระบอก
- **Data Flow**: ข้อมูลที่รับ ส่ง หรือบันทึก; ชื่อเส้นเป็นข้อมูลที่ไหล ไม่ใช่ชื่อกิจกรรม
- Level 0 แสดง Process 0 หนึ่งรายการ ไม่มี Data Store; Level 1 แตก Process 0 เป็น process หลัก; Level 2 แตก process ที่มีงานย่อยหลายขั้น

## การจับคู่ Process กับ Entity ใน ERD

| Process | หน้าที่ | Entity ที่อ่าน/บันทึก |
|---|---|---|
| 1.0 จัดการบัญชีและบทบาท | เข้าสู่ระบบผ่าน Google หรือบัญชีที่ระบบรองรับ ตรวจบัญชีและสิทธิ์ | D1: `users`, `roles` |
| 2.0 จัดการคลังโจทย์และสภาพแวดล้อม | Admin จัดการ runtime/ภาษา; Teacher สร้าง/แก้โจทย์ กำหนดภาษา ไลบรารี และชุดทดสอบ | D2: `problems`, `problem_languages`, `problem_libraries`, `test_cases`; D3: `languages` |
| 3.0 จัดการข้อสอบและรายชื่อผู้มีสิทธิ์ | สร้างข้อสอบ เลือกโจทย์ กำหนดคะแนน ลำดับ และรายชื่อผู้เข้าสอบ | D1: `users`; D2/D3: อ่านโจทย์และภาษา; D4: `exams`, `exam_problems`, `exam_whitelists` |
| 4.0 ดำเนินการสอบและรันคำตอบ | ตรวจสิทธิ์ แสดงโจทย์ รับ submission ส่ง runner และบันทึกผลราย test case | D1: `users`; D2/D3: โจทย์ ภาษา และ test cases; D4: `exams`, `exam_problems`, `exam_whitelists`; D5: `submissions`, `submission_test_results` |
| 5.0 ประเมินและประกาศผล | รวมผลตรวจ ประเมินคุณภาพ คำนวณคะแนน ตรวจทาน และเผยแพร่ | D2: `problems`, `test_cases`; D4: `exams`, `exam_problems`; D5: `submissions`, `submission_test_results`; D6: `evaluation_results` |

## 1. Context Diagram (DFD Level 0)

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    S[Student]
    G[Google Identity Provider]
    R[Docker Code Runner]
    L[AI Evaluation Service]
    P0(0 IPASS)

    A -->|คำขอเข้าสู่ระบบและจัดการบทบาท| P0
    P0 -->|ผลเข้าสู่ระบบและสถานะบัญชี| A
    T -->|คำขอเข้าสู่ระบบและข้อมูลโจทย์/ข้อสอบ| P0
    P0 -->|สถานะโจทย์ ข้อสอบ และผลคะแนน| T
    S -->|ข้อมูลเข้าสู่ระบบ คำขอเข้าสอบ และซอร์สโค้ด| P0
    P0 -->|ผลเข้าสู่ระบบ โจทย์ที่เปิดเผย และผลสอบ| S

    P0 -->|คำขอยืนยันตัวตน OAuth| G
    G -->|ข้อมูลยืนยันตัวตน Google| P0
    P0 -->|ซอร์สโค้ดและชุดทดสอบที่ต้องใช้| R
    R -->|ผล compile/run และผลทดสอบ| P0
    P0 -->|ซอร์สโค้ดและเกณฑ์ประเมินที่อนุมัติ| L
    L -->|ผลประเมินและ feedback| P0
```

## 2. DFD Level 1

Level 1 แตก Process 0 เป็น 5 กระบวนการ ใช้ Data Store D1–D6 ตาม entity ใน ERD ฉบับใหม่

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    S[Student]
    G[Google Identity Provider]
    R[Docker Code Runner]
    L[AI Evaluation Service]

    P1(1.0 จัดการบัญชีและบทบาท)
    P2(2.0 จัดการคลังโจทย์และสภาพแวดล้อม)
    P3(3.0 จัดการข้อสอบและรายชื่อผู้มีสิทธิ์)
    P4(4.0 ดำเนินการสอบและรันคำตอบ)
    P5(5.0 ประเมินและประกาศผล)

    D1@{ shape: datastore, label: "D1 บัญชีผู้ใช้และบทบาท" }
    D2@{ shape: datastore, label: "D2 โจทย์ ภาษาโจทย์ ไลบรารี และ test cases" }
    D3@{ shape: datastore, label: "D3 ภาษาที่ระบบรองรับ" }
    D4@{ shape: datastore, label: "D4 ข้อสอบ โจทย์สอบ และรายชื่อผู้มีสิทธิ์" }
    D5@{ shape: datastore, label: "D5 คำตอบและผลทดสอบรายกรณี" }
    D6@{ shape: datastore, label: "D6 ผลประเมินและคะแนน" }

    A -->|ข้อมูลเข้าสู่ระบบและคำสั่งจัดการบทบาท| P1
    T -->|ข้อมูลเข้าสู่ระบบ| P1
    S -->|ข้อมูลเข้าสู่ระบบ| P1
    P1 -->|คำขอ OAuth| G
    G -->|ข้อมูลยืนยันตัวตน| P1
    P1 -->|บัญชีหรือบทบาทที่เพิ่ม/แก้ไข| D1
    D1 -->|บัญชีและบทบาทปัจจุบัน| P1
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| A
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| S

    A -->|ข้อมูลภาษาและ runtime ที่เปิดใช้| P2
    P2 -->|สถานะภาษาและ runtime| A
    T -->|ข้อมูลโจทย์ ภาษา ไลบรารี และ test cases| P2
    D1 -->|ข้อมูลผู้สร้างโจทย์| P2
    D3 -->|รายการภาษาและ runtime ที่เปิดใช้| P2
    P2 -->|โจทย์ ภาษา ไลบรารี และ test cases ที่บันทึก| D2
    D2 -->|ข้อมูลคลังโจทย์ปัจจุบัน| P2
    P2 -->|ข้อมูลภาษาและ runtime ที่เพิ่ม/แก้ไข| D3
    P2 -->|รายละเอียดและสถานะโจทย์| T

    T -->|รายละเอียดข้อสอบ โจทย์ คะแนน และรายชื่อผู้สอบ| P3
    D1 -->|บัญชีและข้อมูลผู้เรียน| P3
    D2 -->|โจทย์และ test cases ที่เลือกได้| P3
    D3 -->|ภาษาและ runtime ของโจทย์| P3
    P3 -->|ข้อสอบ โจทย์สอบ และรายชื่อผู้มีสิทธิ์| D4
    D4 -->|ข้อมูลข้อสอบและรายชื่อปัจจุบัน| P3
    P3 -->|สถานะข้อสอบและรายชื่อผู้มีสิทธิ์| T

    S -->|คำขอเข้าสอบและซอร์สโค้ด| P4
    D1 -->|บัญชีและสถานะผู้สอบ| P4
    D2 -->|โจทย์ที่เปิดเผยและชุดทดสอบ| P4
    D3 -->|ภาษาและ runtime ที่ใช้ส่งคำตอบ| P4
    D4 -->|สถานะข้อสอบ โจทย์สอบ และสิทธิ์ผู้สอบ| P4
    P4 -->|submission และผลทดสอบรายกรณี| D5
    D5 -->|ประวัติคำตอบและสถานะการรัน| P4
    P4 -->|ซอร์สโค้ด ภาษา และชุดทดสอบ| R
    R -->|ผล compile/run และ verdict ราย test case| P4
    P4 -->|โจทย์ที่เปิดเผยและสถานะ submission| S

    T -->|คำสั่งตรวจทานหรือประกาศผล| P5
    D2 -->|โจทย์ เกณฑ์ประเมิน และคะแนน test cases| P5
    D4 -->|คะแนนเต็มและสถานะข้อสอบ| P5
    D5 -->|ซอร์สโค้ดและผลทดสอบ| P5
    P5 -->|ซอร์สโค้ดและเกณฑ์ประเมิน| L
    L -->|ผลประเมินคุณภาพและ feedback| P5
    P5 -->|ผลประเมิน คะแนน และ feedback| D6
    D6 -->|คะแนนและผลประเมินที่บันทึก| P5
    P5 -->|คะแนนและ feedback สำหรับตรวจทาน| T
    P5 -->|ผลสอบที่ประกาศแล้ว| S
```

## 3. DFD Level 2

แผนภาพทั้งหมดอยู่ในไฟล์นี้และแยกหนึ่งแผนภาพต่อหนึ่ง process ย่อย แต่ละแผนภาพแสดง process เดียว พร้อมเส้นข้อมูลเข้า/ออกโดยตรง ส่วนข้อมูลที่เชื่อมกับ process ย่อยอื่นระบุไว้ใต้แผนภาพนั้น

### Process 1.0 — จัดการบัญชีและบทบาท

#### Process 1.1 — รับข้อมูลเข้าสู่ระบบ

แผนภาพนี้แสดงเฉพาะ process 1.1 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
A[Admin]
T[Teacher]
S[Student]
G[Google Identity Provider]
P11(1.1 รับข้อมูลเข้าสู่ระบบ)
    A -->|อีเมล/รหัสผ่านหรือคำขอ Google| P11
    T -->|อีเมล/รหัสผ่านหรือคำขอ Google| P11
    S -->|อีเมล/รหัสผ่านหรือคำขอ Google| P11
    P11 -->|คำขอ OAuth เมื่อเลือก Google| G
    G -->|ข้อมูลยืนยันตัวตน| P11
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 1.2**: ข้อมูลเข้าสู่ระบบหรือ Google subject

#### Process 1.2 — ยืนยันตัวตนและค้น/ปรับบัญชี

แผนภาพนี้แสดงเฉพาะ process 1.2 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D1@{ shape: datastore, label: "D1 users และ roles" }
P12(1.2 ยืนยันตัวตนและค้น/ปรับบัญชี)
    D1 -->|บัญชีผู้ใช้และสถานะปัจจุบัน| P12
    P12 -->|บัญชีใหม่/ข้อมูลบัญชีและเวลาเข้าสู่ระบบ| D1
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 1.1**: ข้อมูลเข้าสู่ระบบหรือ Google subject
- **ส่งให้ 1.3**: บัญชีที่ยืนยันแล้ว

#### Process 1.3 — ตรวจสอบบทบาทและสิทธิ์

แผนภาพนี้แสดงเฉพาะ process 1.3 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D1@{ shape: datastore, label: "D1 users และ roles" }
A[Admin]
T[Teacher]
S[Student]
P13(1.3 ตรวจสอบบทบาทและสิทธิ์)
    D1 -->|บทบาทที่ผูกกับบัญชี| P13
    A -->|คำสั่งกำหนดหรือแก้บทบาท| P13
    P13 -->|บทบาทที่กำหนดหรือแก้ไข| D1
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์| A
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์| S
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 1.2**: บัญชีที่ยืนยันแล้ว

### Process 2.0 — จัดการคลังโจทย์และสภาพแวดล้อม

#### Process 2.1 — สร้าง/แก้ไขข้อมูลโจทย์

แผนภาพนี้แสดงเฉพาะ process 2.1 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
T[Teacher]
D1@{ shape: datastore, label: "D1 users และ roles" }
D2@{ shape: datastore, label: "D2 problems, problem_languages, problem_libraries, test_cases" }
P21(2.1 สร้าง/แก้ไขข้อมูลโจทย์)
    T -->|ชื่อ หมวดหมู่ statement และรายละเอียดโจทย์| P21
    D1 -->|บัญชีผู้สอนและสิทธิ์จัดการโจทย์| P21
    P21 -->|โจทย์และ reference solution| D2
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

#### Process 2.2 — กำหนดภาษาและไลบรารี

แผนภาพนี้แสดงเฉพาะ process 2.2 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D2@{ shape: datastore, label: "D2 problems, problem_languages, problem_libraries, test_cases" }
A[Admin]
D3@{ shape: datastore, label: "D3 languages" }
T[Teacher]
P22(2.2 กำหนดภาษาและไลบรารี)
    D2 -->|โจทย์ปัจจุบัน| P22
    A -->|เพิ่ม/แก้ภาษา เวอร์ชัน และ Docker image| P22
    D3 -->|ภาษา เวอร์ชัน และ Docker image ที่เปิดใช้| P22
    T -->|ภาษาอ้างอิง ภาษาอนุญาต และ library policy| P22
    P22 -->|การกำหนดภาษาและไลบรารีต่อโจทย์| D2
    P22 -->|ข้อมูลภาษาและ runtime ที่เพิ่ม/แก้ไข| D3
    P22 -->|สถานะการตั้งค่าภาษาและ runtime| A
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

#### Process 2.3 — จัดการ test cases และเผยแพร่โจทย์

แผนภาพนี้แสดงเฉพาะ process 2.3 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D2@{ shape: datastore, label: "D2 problems, problem_languages, problem_libraries, test_cases" }
T[Teacher]
P23(2.3 จัดการ test cases และเผยแพร่โจทย์)
    D2 -->|โจทย์และข้อกำหนดปัจจุบัน| P23
    T -->|test cases และคำสั่งเผยแพร่| P23
    P23 -->|ข้อมูล test cases และสถานะโจทย์| D2
    P23 -->|รายละเอียดและสถานะโจทย์| T
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- ไม่มีเส้นข้อมูลโดยตรงไปยัง process ย่อยอื่น

### Process 3.0 — จัดการข้อสอบและรายชื่อผู้มีสิทธิ์

#### Process 3.1 — กำหนดรายละเอียดข้อสอบ

แผนภาพนี้แสดงเฉพาะ process 3.1 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
T[Teacher]
P31(3.1 กำหนดรายละเอียดข้อสอบ)
    T -->|ชื่อ คำอธิบาย room code และช่วงเวลา| P31
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 3.4**: รายละเอียดข้อสอบและนโยบายการแสดงผล

#### Process 3.2 — เลือกโจทย์ คะแนน และภาษา

แผนภาพนี้แสดงเฉพาะ process 3.2 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
T[Teacher]
D2@{ shape: datastore, label: "D2 problems และ problem_languages" }
D3@{ shape: datastore, label: "D3 languages" }
P32(3.2 เลือกโจทย์ คะแนน และภาษา)
    T -->|โจทย์ที่เลือก คะแนน และลำดับข้อ| P32
    D2 -->|โจทย์ที่เผยแพร่และภาษาที่ใช้ได้| P32
    D3 -->|ภาษาและ runtime ที่เปิดใช้| P32
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 3.4**: รายการโจทย์สอบและคะแนนเต็ม

#### Process 3.3 — กำหนดรายชื่อผู้มีสิทธิ์

แผนภาพนี้แสดงเฉพาะ process 3.3 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
T[Teacher]
D1@{ shape: datastore, label: "D1 users" }
P33(3.3 กำหนดรายชื่อผู้มีสิทธิ์)
    T -->|รหัสผู้เรียนหรืออีเมลที่อนุญาต| P33
    D1 -->|บัญชีผู้เรียนที่ตรงกับรายชื่อ| P33
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 3.4**: รายชื่อผู้มีสิทธิ์สอบ

#### Process 3.4 — ตรวจสอบและบันทึกข้อสอบ

แผนภาพนี้แสดงเฉพาะ process 3.4 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D4@{ shape: datastore, label: "D4 exams, exam_problems, exam_whitelists" }
T[Teacher]
P34(3.4 ตรวจสอบและบันทึกข้อสอบ)
    P34 -->|ข้อสอบ โจทย์สอบ และ whitelist| D4
    D4 -->|สถานะข้อสอบและรายชื่อผู้มีสิทธิ์ปัจจุบัน| P34
    P34 -->|สถานะและรายชื่อผู้เข้าสอบ| T
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 3.1**: รายละเอียดข้อสอบและนโยบายการแสดงผล
- **รับจาก 3.2**: รายการโจทย์สอบและคะแนนเต็ม
- **รับจาก 3.3**: รายชื่อผู้มีสิทธิ์สอบ

### Process 4.0 — ดำเนินการสอบและรันคำตอบ

#### Process 4.1 — ตรวจข้อสอบและสิทธิ์ผู้สอบ

แผนภาพนี้แสดงเฉพาะ process 4.1 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
S[Student]
D1@{ shape: datastore, label: "D1 users" }
D4@{ shape: datastore, label: "D4 exams, exam_problems และ exam_whitelists" }
P41(4.1 ตรวจข้อสอบและสิทธิ์ผู้สอบ)
    S -->|คำขอเข้าสอบและ room code ถ้ามี| P41
    D1 -->|บัญชีและสถานะผู้เรียน| P41
    D4 -->|สถานะสอบและรายชื่อผู้มีสิทธิ์| P41
    P41 -->|ผลตรวจสิทธิ์เข้าสอบ| S
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 4.2**: ข้อสอบที่ผู้เรียนเข้าถึงได้

#### Process 4.2 — แสดงข้อสอบและโจทย์ที่เปิดเผย

แผนภาพนี้แสดงเฉพาะ process 4.2 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D4@{ shape: datastore, label: "D4 exams, exam_problems และ exam_whitelists" }
D2@{ shape: datastore, label: "D2 problems, test_cases และ problem_libraries" }
D3@{ shape: datastore, label: "D3 languages" }
S[Student]
P42(4.2 แสดงข้อสอบและโจทย์ที่เปิดเผย)
    D4 -->|รายการโจทย์สอบ คะแนน และลำดับ| P42
    D2 -->|statement และ test cases ที่เปิดเผย| P42
    D3 -->|ภาษาและ runtime ที่อนุญาต| P42
    P42 -->|โจทย์และตัวเลือกภาษา| S
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 4.1**: ข้อสอบที่ผู้เรียนเข้าถึงได้

#### Process 4.3 — รับและบันทึก submission

แผนภาพนี้แสดงเฉพาะ process 4.3 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
S[Student]
D5@{ shape: datastore, label: "D5 submissions และ submission_test_results" }
P43(4.3 รับและบันทึก submission)
    S -->|exam problem ภาษา และซอร์สโค้ด| P43
    D5 -->|attempt ล่าสุดและสถานะเดิม| P43
    P43 -->|submission ใหม่| D5
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 4.4**: ข้อมูลคำตอบสำหรับประมวลผล

#### Process 4.4 — ส่งรันและบันทึกผลทดสอบ

แผนภาพนี้แสดงเฉพาะ process 4.4 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D2@{ shape: datastore, label: "D2 problems, test_cases และ problem_libraries" }
D3@{ shape: datastore, label: "D3 languages" }
R[Docker Code Runner]
D5@{ shape: datastore, label: "D5 submissions และ submission_test_results" }
S[Student]
P44(4.4 ส่งรันและบันทึกผลทดสอบ)
    D2 -->|hidden/public test cases, library policy และข้อกำหนดการรัน| P44
    D3 -->|Docker image และ runtime version| P44
    P44 -->|ซอร์สโค้ดและ test cases| R
    R -->|ผล compile/run, output และสถานะราย test case| P44
    P44 -->|verdict และ metadata ราย test case| D5
    P44 -->|สถานะการส่งและผลตรวจที่เปิดเผยได้| S
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 4.3**: ข้อมูลคำตอบสำหรับประมวลผล

### Process 5.0 — ประเมินและประกาศผล

#### Process 5.1 — รวบรวมผลทดสอบและคำนวณคะแนนกรณีทดสอบ

แผนภาพนี้แสดงเฉพาะ process 5.1 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D5@{ shape: datastore, label: "D5 submissions และ submission_test_results" }
D2@{ shape: datastore, label: "D2 problems และ test_cases" }
P51(5.1 รวบรวมผลทดสอบและคำนวณคะแนนกรณีทดสอบ)
    D5 -->|submission และผล verdict ต่อ test case| P51
    D2 -->|test cases น้ำหนัก และเกณฑ์โจทย์| P51
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **ส่งให้ 5.3**: หลักฐานผลทดสอบและคะแนนกรณีทดสอบ
- **ส่งให้ 5.2**: ซอร์สโค้ดและผลทดสอบที่ต้องประเมิน

#### Process 5.2 — ประเมิน logic และคุณภาพโค้ด

แผนภาพนี้แสดงเฉพาะ process 5.2 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D2@{ shape: datastore, label: "D2 problems และ test_cases" }
L[AI Evaluation Service]
P52(5.2 ประเมิน logic และคุณภาพโค้ด)
    D2 -->|statement, reference solution และ semantic threshold| P52
    P52 -->|ซอร์สโค้ดและเกณฑ์ประเมินที่อนุมัติ| L
    L -->|logic similarity, code quality และ feedback| P52
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 5.1**: ซอร์สโค้ดและผลทดสอบที่ต้องประเมิน
- **ส่งให้ 5.3**: ผลประเมิน AI และ library compliance

#### Process 5.3 — คำนวณและบันทึกคะแนน

แผนภาพนี้แสดงเฉพาะ process 5.3 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D4@{ shape: datastore, label: "D4 exams และ exam_problems" }
D6@{ shape: datastore, label: "D6 evaluation_results" }
P53(5.3 คำนวณและบันทึกคะแนน)
    D4 -->|คะแนนเต็มและนโยบายข้อสอบ| P53
    P53 -->|คะแนนรวม วิธีประเมิน และ feedback| D6
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 5.1**: หลักฐานผลทดสอบและคะแนนกรณีทดสอบ
- **รับจาก 5.2**: ผลประเมิน AI และ library compliance
- **ส่งให้ 5.4**: คะแนนรอตรวจทาน

#### Process 5.4 — ให้ผู้สอนตรวจทานและประกาศผล

แผนภาพนี้แสดงเฉพาะ process 5.4 พร้อม entity และ data store ที่รับ/ส่งข้อมูลโดยตรง

```mermaid
flowchart LR
D6@{ shape: datastore, label: "D6 evaluation_results" }
T[Teacher]
S[Student]
P54(5.4 ให้ผู้สอนตรวจทานและประกาศผล)
    D6 -->|ผลประเมินที่บันทึก| P54
    T -->|คำสั่งตรวจทานหรือประกาศผล| P54
    P54 -->|คะแนนและ feedback สำหรับผู้สอน| T
    P54 -->|คะแนนและ feedback ที่อนุญาตให้ดู| S
```

## ข้อมูลที่เชื่อมกับ process ย่อยอื่น

- **รับจาก 5.3**: คะแนนรอตรวจทาน

## 4. Data Dictionary ระดับ DFD

### 4.1 Data Store

| Data Store | Entity จาก ERD | ข้อมูลหลัก |
|---|---|---|
| D1 บัญชีผู้ใช้และบทบาท | `users`, `roles` | รหัสผู้ใช้ อีเมล รหัสนักศึกษา สถานะ ข้อมูลยืนยันตัวตน และบทบาท |
| D2 คลังโจทย์ | `problems`, `problem_languages`, `problem_libraries`, `test_cases` | รายละเอียดโจทย์ คะแนนเต็ม reference solution การกำหนดภาษา/ไลบรารี และชุดทดสอบ |
| D3 ภาษาที่ระบบรองรับ | `languages` | ชื่อภาษา เวอร์ชัน นามสกุลไฟล์ Docker image และสถานะเปิดใช้งาน |
| D4 การสอบและสิทธิ์ | `exams`, `exam_problems`, `exam_whitelists` | รายละเอียดสอบ room code เวลาเปิด/ปิด ความเป็นสาธารณะ โจทย์ คะแนน ลำดับ และรายชื่อผู้มีสิทธิ์ |
| D5 คำตอบและผลทดสอบ | `submissions`, `submission_test_results` | ซอร์สโค้ด attempt สถานะ จำนวนเคส ผลลัพธ์จริง verdict คะแนน semantic และข้อมูล runtime |
| D6 ผลประเมิน | `evaluation_results` | วิธีประเมิน library compliance คะแนน logic/คุณภาพ คะแนนสุดท้าย และ feedback |

### 4.2 External Entity

| Entity | หน้าที่และข้อมูลที่แลกเปลี่ยน |
|---|---|
| Admin | เข้าสู่ระบบและจัดการบทบาท/บัญชีตามสิทธิ์ที่ระบบกำหนด |
| Teacher | สร้างโจทย์และข้อสอบ เลือกโจทย์ กำหนดผู้เข้าสอบ ตรวจทานและประกาศผล |
| Student | เข้าสู่ระบบ เข้าสอบ ส่งซอร์สโค้ด และดูผลที่เปิดเผย |
| Google Identity Provider | ตรวจตัวตน Google เมื่อผู้ใช้เลือก login ด้วย Google |
| Docker Code Runner | รับซอร์สโค้ดกับ test cases แล้วคืนผล compile/run และผลรายกรณี |
| AI Evaluation Service | ประเมิน logic/คุณภาพจากข้อมูลที่ระบบอนุมัติและส่งผลประเมินกลับ |

### 4.3 Process Specification

| Process | รายละเอียด | Input หลัก | Output หลัก |
|---|---|---|---|
| 1.0 จัดการบัญชีและบทบาท | ตรวจข้อมูลเข้าสู่ระบบ จับคู่บัญชี อัปเดต last login และตรวจบทบาท | อีเมล/รหัสผ่านหรือ Google identity, บัญชีและ roles | ผลเข้าสู่ระบบ บัญชี และสิทธิ์ |
| 2.0 จัดการคลังโจทย์และสภาพแวดล้อม | จัดการโจทย์ ภาษา ไลบรารี และ test cases ก่อนเผยแพร่ | รายละเอียดโจทย์ ภาษา/เวอร์ชัน กติกาไลบรารี test cases | โจทย์และข้อกำหนดสำหรับการสอบ |
| 3.0 จัดการข้อสอบและรายชื่อผู้มีสิทธิ์ | สร้างข้อสอบ เลือกโจทย์/คะแนน/ลำดับ และเพิ่มผู้เรียนใน whitelist | รายละเอียดข้อสอบ โจทย์ รายชื่อผู้เรียน | ข้อสอบที่บันทึกและรายชื่อผู้มีสิทธิ์ |
| 4.0 ดำเนินการสอบและรันคำตอบ | ตรวจสิทธิ์ แสดงข้อมูลที่เปิดเผย รับ submission ส่ง runner และเก็บผลราย test case | คำขอเข้าสอบ ซอร์สโค้ด ภาษา โจทย์และ test cases | สถานะ submission และผลรัน |
| 5.0 ประเมินและประกาศผล | รวมคะแนนกรณีทดสอบ ประเมินเพิ่มเติม บันทึกคะแนนและเผยแพร่หลังตรวจทาน | submission ผลทดสอบ เกณฑ์ คะแนนเต็ม คำสั่งผู้สอน | evaluation result คะแนน และ feedback |

## 5. จุดที่ ERD ใหม่เปลี่ยนจาก DFD เดิม และข้อควรยืนยัน

- ไม่มี `courses`, `course_sections`, `section_teachers`, `enrollments` ใน ERD ใหม่ ดังนั้น DFD นี้ตัดขั้นตอนรายวิชา/กลุ่มเรียนออก และใช้ `exam_whitelists` แทนการคัดผู้เข้าสอบจาก roster กลุ่มเรียน
- ERD ใหม่ไม่มี `audit_events` จึงไม่มี process หรือ Data Store สำหรับ audit trail ใน DFD ฉบับนี้
- ERD ใหม่เพิ่ม `password_hash` ควบคู่กับ `google_sub`; DFD แสดงข้อมูลเข้าสู่ระบบทั้งสองทาง แต่ login ด้วยรหัสผ่านจะใช้ได้เมื่อผลิตภัณฑ์กำหนดให้รองรับจริง
- ERD ใหม่มี `time_limit_ms` และ `memory_limit_mb` ใน `problems` รวมทั้ง `reference_solution` โดย DFD ส่ง execution settings ให้ Runner และจำกัดการใช้ reference solution ไว้ใน process ประเมินภายใน
- หมายเหตุ: ข้อจำกัดเวลาหน่วยความจำใน ERD ใหม่นี้ต่างจากข้อสรุปก่อนหน้าที่ไม่ต้องเก็บ limits ในฐานข้อมูล และให้ Docker เป็นผู้หยุดงานค้าง เอกสาร DFD นี้อธิบายตาม ERD ที่แนบ แต่ควรยืนยันว่าฟิลด์ดังกล่าวเป็นข้อกำหนดที่อนุมัติแล้วก่อนใช้เป็นนโยบายจริง
- ERD ใหม่แสดง `room_code` แต่ไม่ได้บอกว่าเก็บเป็น plain text หรือ hash; DFD จึงเรียกเป็นข้อมูลรหัสห้องโดยไม่กำหนดวิธีจัดเก็บ
- ERD ใหม่ใช้ `is_public`, `exam_whitelists`, `allow_review` และ `leaderboard_enabled`; การตรวจสิทธิ์และการแสดงข้อมูลจึงอิงสถานะและนโยบายเหล่านี้
- ERD ไม่ได้ระบุสูตรคะแนนรวม เกณฑ์ required test case หรือเงื่อนไขการเปิดเผย feedback ครบถ้วน; DFD ไม่กำหนดสูตร/นโยบายเพิ่มเอง

## รูปแบบแผนภาพ

แผนภาพทั้ง Level 0, Level 1 และ Level 2 อยู่ในเอกสารนี้ในรูปแบบ Mermaid เพื่อให้แก้ไขเส้นและข้อความจาก source เดียวกันได้ แนะนำเปิดด้วย Markdown Preview ที่รองรับ Mermaid 11.3 ขึ้นไป เพื่อแสดง Data Store shape ได้ถูกต้อง
