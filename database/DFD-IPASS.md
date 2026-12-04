# DFD ระบบ IPASS

เอกสารฉบับนี้จัดทำใหม่โดยเริ่มจากขอบเขตและความต้องการของระบบ IPASS แล้วเทียบข้อมูลกับ `database/schema.sql` ใช้แนวทาง Top-Down ตามเอกสารสอน: ทำ Context Diagram ก่อน, สร้าง DFD Level 1 จากตารางความสัมพันธ์ของ process, แล้วแตกเฉพาะ process ที่มีงานย่อยซับซ้อนเป็น Level 2

## สัญลักษณ์

- สี่เหลี่ยม: External Entity
- สี่เหลี่ยมมุมมน: Process; หมายเลข process ใช้เทียบข้ามระดับ
- ทรงกระบอก: Data Store (ใน Mermaid ใช้รูปทรงฐานข้อมูลแทนคลังข้อมูล)
- ลูกศร: Data Flow; ชื่อเส้นเป็นข้อมูล ไม่ใช่ชื่อกิจกรรม

## หลักการจัดทำและตรวจความสมดุล

- Context Diagram มี Process 0 เพียงหนึ่ง process ไม่มี Data Store และไม่มีขั้นตอนภายใน
- Level 1 ใช้ External Entity เดียวกับ Context Diagram และคงชื่อ/ทิศทาง data flow ระหว่าง Entity กับระบบให้ตรงกัน
- Level 1 แบ่งเป็น 7 process หลัก พร้อม Data Store ที่อ้างอิงกลุ่มตารางจริง
- Level 2 แตก process 1.0–6.0 ซึ่งมีอย่างน้อย 3 งานย่อย ส่วน 7.0 เป็นงานบันทึก/ค้นประวัติที่ไม่แตกเพิ่มในรอบนี้
- Level 2 ใช้ Data Store เดียวกับที่เชื่อมใน process แม่ และคง data flow ที่ข้ามขอบเขต process ให้ตรงกับ Level 1; เพิ่มได้เฉพาะ flow ระหว่างงานย่อย
- ตารางความสัมพันธ์และ Data Dictionary ด้านล่างใช้ตรวจแหล่งที่มา ปลายทาง และโครงสร้างข้อมูลของเส้นแต่ละกลุ่ม

## 1. ตารางความสัมพันธ์ขององค์ประกอบสำหรับแต่ละ Process

| Process | External Entity และ Data Flow | Data Store และ Data Flow |
|---|---|---|
| 1.0 จัดการบัญชีและสิทธิ์ | Admin ส่งคำขอเข้าสู่ระบบและจัดการบัญชี/บทบาท; Teacher และ Student ส่งคำขอเข้าสู่ระบบ; Google ส่งข้อมูลยืนยันตัวตนกลับ | D1 อ่าน/บันทึกบัญชีและบทบาท |
| 2.0 จัดการรายวิชาและกลุ่มเรียน | Admin ส่งข้อมูลรายวิชา; Teacher ส่งข้อมูลกลุ่มเรียนและรายชื่อผู้เรียน; ระบบส่งสถานะรายวิชา/รายชื่อกลับ | D1 อ่านบัญชีผู้ใช้; D2 อ่าน/บันทึกรายวิชา กลุ่มเรียน ผู้สอน และการลงทะเบียน |
| 3.0 จัดการคลังโจทย์ | Teacher ส่งข้อมูลโจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases; ระบบส่งรายละเอียด/สถานะโจทย์กลับ | D1 อ่านข้อมูลผู้สร้าง; D3 อ่าน/บันทึกโจทย์ เวอร์ชัน ข้อกำหนด และ test cases |
| 4.0 จัดเตรียมและกำหนดการสอบ | Teacher ส่งรายละเอียดสอบ กลุ่มเป้าหมาย ผู้เข้าสอบ โจทย์ และคะแนน; ระบบส่งสถานะสอบ/รายชื่อผู้มีสิทธิ์กลับ | D1 อ่านผู้สร้าง; D2 อ่านกลุ่มเรียนและสมาชิก; D3 อ่านโจทย์ที่เผยแพร่; D4 อ่าน/บันทึกข้อสอบและผู้เข้าสอบ |
| 5.0 ดำเนินการสอบและรับคำตอบ | Student ส่งคำขอเข้าสอบและซอร์สโค้ด; ระบบส่งโจทย์ที่เปิดเผยและสถานะการส่ง; Runner รับงานรันและส่งผลกลับ | D1 อ่านข้อมูลผู้ใช้; D3 อ่าน statement ภาษา และ test cases; D4 อ่านตารางสอบ/สิทธิ์/โจทย์; D5 อ่าน/บันทึก submission และผลรัน |
| 6.0 ตรวจประเมินและประกาศผล | Teacher ส่งคำสั่งตรวจทาน/ประกาศผล; Student รับคะแนนที่ประกาศ; AI รับหลักฐานและส่งผลประเมิน | D3 อ่านเกณฑ์และ test case; D4 อ่านคะแนนเต็ม/สถานะสอบและบันทึกเวลาประกาศ; D5 อ่านคำตอบ/ผลรัน; D6 อ่าน/บันทึกผลประเมินและคะแนน |
| 7.0 บันทึกและค้นประวัติเหตุการณ์ | Process 1.0–6.0 ส่งเหตุการณ์; Admin ส่งเงื่อนไขค้นและรับประวัติ | D7 บันทึกและอ่าน audit events |

## 2. Context Diagram (DFD Level 0)

ระบบ IPASS เป็น Process 0 เดียว แสดงเฉพาะขอบเขตและข้อมูลที่แลกเปลี่ยนกับผู้ใช้/ระบบภายนอก ไม่แสดงตารางหรือ process ย่อย

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    S[Student]
    G[Google Identity Provider]
    R[Docker Code Runner]
    L[AI Evaluation Service]
    P0(0 IPASS)

    A -->|คำขอเข้าสู่ระบบและข้อมูลบัญชี/บทบาท| P0
    P0 -->|ผลเข้าสู่ระบบ สถานะบัญชี และสิทธิ์| A
    A -->|คำขอจัดการรายวิชา| P0
    P0 -->|ผลจัดการรายวิชา| A
    A -->|เงื่อนไขค้นประวัติกิจกรรม| P0
    P0 -->|ประวัติกิจกรรมของระบบ| A

    T -->|ข้อมูลกลุ่มเรียนและรายชื่อผู้เรียน| P0
    P0 -->|รายชื่อและสถานะกลุ่มเรียน| T
    T -->|ข้อมูลโจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases| P0
    P0 -->|รายละเอียดและสถานะโจทย์| T
    T -->|รายละเอียดสอบ กลุ่มเป้าหมาย โจทย์ และคะแนน| P0
    P0 -->|สถานะสอบ รายชื่อผู้มีสิทธิ์ และผลคะแนน| T
    T -->|คำสั่งตรวจทานหรือประกาศผล| P0

    T -->|คำขอเข้าสู่ระบบ| P0
    S -->|คำขอเข้าสู่ระบบและคำขอเข้าสอบ| P0
    S -->|ซอร์สโค้ดและภาษาที่ใช้| P0
    P0 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P0 -->|ผลเข้าสู่ระบบและสิทธิ์| S
    P0 -->|โจทย์ที่เปิดเผยและสถานะการส่ง| S
    P0 -->|คะแนนและ feedback ที่ประกาศแล้ว| S

    P0 -->|คำขอยืนยันตัวตน OAuth| G
    G -->|ข้อมูลยืนยันตัวตนและบัญชี Google| P0
    P0 -->|ซอร์สโค้ด ภาษา และ test cases| R
    R -->|ผล compile/run และผลตรวจราย test case| P0
    P0 -->|ซอร์สโค้ด หลักฐานผลทดสอบ และเกณฑ์ประเมิน| L
    L -->|ผลประเมินคุณภาพและ feedback| P0
```

## 3. DFD Level 1

แผนภาพภาพรวมมี 7 process หลักตามกลุ่มงานของระบบ และใช้ Data Store D1–D7 ตาม schema

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    S[Student]
    G[Google Identity Provider]
    R[Docker Code Runner]
    L[AI Evaluation Service]

    P1(1.0 จัดการบัญชีและสิทธิ์)
    P2(2.0 จัดการรายวิชาและกลุ่มเรียน)
    P3(3.0 จัดการคลังโจทย์)
    P4(4.0 จัดเตรียมและกำหนดการสอบ)
    P5(5.0 ดำเนินการสอบและรับคำตอบ)
    P6(6.0 ตรวจประเมินและประกาศผล)
    P7(7.0 บันทึกและค้นประวัติเหตุการณ์)

    D1[(D1 บัญชีและบทบาท)]
    D2[(D2 รายวิชาและกลุ่มเรียน)]
    D3[(D3 คลังโจทย์และ test cases)]
    D4[(D4 การสอบและผู้เข้าสอบ)]
    D5[(D5 คำตอบและผลรัน)]
    D6[(D6 ผลประเมินและคะแนน)]
    D7[(D7 ประวัติเหตุการณ์)]

    A -->|คำขอเข้าสู่ระบบและข้อมูลบัญชี/บทบาท| P1
    P1 -->|ผลเข้าสู่ระบบ สถานะบัญชี และสิทธิ์| A
    T -->|คำขอเข้าสู่ระบบ| P1
    S -->|คำขอเข้าสู่ระบบ| P1
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P1 -->|ผลเข้าสู่ระบบและสิทธิ์| S
    P1 -->|คำขอ OAuth| G
    G -->|ข้อมูลยืนยันตัวตน| P1
    P1 -->|บัญชีและบทบาทที่สร้างหรือแก้ไข| D1
    D1 -->|บัญชีผู้ใช้และบทบาทปัจจุบัน| P1

    A -->|ข้อมูลรายวิชา| P2
    T -->|ข้อมูลกลุ่มเรียนและรายชื่อผู้เรียน| P2
    P2 -->|ผลจัดการรายวิชา| A
    P2 -->|รายชื่อและสถานะกลุ่มเรียน| T
    D1 -->|บัญชีผู้สอนและผู้เรียน| P2
    P2 -->|รายวิชา กลุ่มเรียน ผู้สอน และการลงทะเบียนที่เปลี่ยนแปลง| D2
    D2 -->|ข้อมูลรายวิชา กลุ่มเรียน และ roster ปัจจุบัน| P2

    T -->|โจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases| P3
    P3 -->|รายละเอียดและสถานะโจทย์| T
    D1 -->|ข้อมูลผู้สร้างโจทย์| P3
    P3 -->|โจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases ที่บันทึก| D3
    D3 -->|โจทย์และเวอร์ชันปัจจุบัน| P3

    T -->|รายละเอียดสอบ กลุ่มเป้าหมาย โจทย์ และคะแนน| P4
    P4 -->|สถานะสอบและรายชื่อผู้มีสิทธิ์| T
    D1 -->|บัญชีผู้สร้างการสอบ| P4
    D2 -->|กลุ่มเรียนและสมาชิก| P4
    D3 -->|โจทย์และเวอร์ชันที่เผยแพร่| P4
    P4 -->|กำหนดการ กลุ่มเป้าหมาย ผู้เข้าสอบ และโจทย์สอบ| D4
    D4 -->|รายละเอียดสอบและรายชื่อผู้มีสิทธิ์ปัจจุบัน| P4

    S -->|คำขอเข้าสอบ| P5
    P5 -->|โจทย์ที่เปิดเผยและสถานะการส่ง| S
    S -->|ซอร์สโค้ดและภาษาที่ใช้| P5
    D1 -->|บัญชีและข้อมูลผู้สอบ| P5
    D3 -->|statement ภาษา และ test cases| P5
    D4 -->|เวลา สิทธิ์ และโจทย์สอบ| P5
    P5 -->|submission และผลตรวจราย test case| D5
    D5 -->|สถานะและประวัติ attempt| P5
    P5 -->|ซอร์สโค้ด ภาษา และ test cases| R
    R -->|ผล compile/run และผลราย test case| P5

    T -->|คำสั่งตรวจทานหรือประกาศผล| P6
    D3 -->|คะแนน test cases และเกณฑ์ประเมิน| P6
    D4 -->|คะแนนเต็มและสถานะเผยแพร่| P6
    D5 -->|ซอร์สโค้ดและผลทดสอบ| P6
    P6 -->|ซอร์สโค้ด หลักฐาน และเกณฑ์ประเมิน| L
    L -->|ผลประเมินคุณภาพและ feedback| P6
    P6 -->|ผลประเมินและคะแนนรายข้อ| D6
    D6 -->|ผลประเมินเดิมและคะแนนที่คำนวณ| P6
    P6 -->|สถานะและเวลาประกาศผล| D4
    P6 -->|คะแนนและ feedback| T
    P6 -->|คะแนนและ feedback ที่ประกาศแล้ว| S

    P1 -->|เหตุการณ์บัญชีและสิทธิ์| P7
    P2 -->|เหตุการณ์รายวิชาและกลุ่มเรียน| P7
    P3 -->|เหตุการณ์คลังโจทย์| P7
    P4 -->|เหตุการณ์จัดสอบ| P7
    P5 -->|เหตุการณ์เข้าสอบและส่งคำตอบ| P7
    P6 -->|เหตุการณ์ตรวจและประกาศผล| P7
    A -->|เงื่อนไขค้นประวัติกิจกรรม| P7
    P7 -->|ประวัติกิจกรรมของระบบ| A
    P7 -->|เหตุการณ์ที่จัดรูปแบบแล้ว| D7
    D7 -->|ประวัติเหตุการณ์ตามเงื่อนไขค้น| P7
```

## 4. DFD Level 2

Level 2 ต่อไปนี้แตก process 1.0–6.0 ที่มีหลายขั้นตอน ข้อมูลที่ข้ามขอบเขตของ process แม่ยังคงทิศทางและความหมายเดิมจาก Level 1

### 4.1 Level 2 ของ Process 1.0 — จัดการบัญชีและสิทธิ์

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    S[Student]
    G[Google Identity Provider]
    D1[(D1 บัญชีและบทบาท)]
    P11(1.1 ยืนยันตัวตนผ่าน Google)
    P12(1.2 ตรวจสอบและจัดการบัญชีผู้ใช้)
    P13(1.3 กำหนดและตรวจสอบบทบาท)

    A -->|คำขอเข้าสู่ระบบ| P11
    T -->|คำขอเข้าสู่ระบบ| P11
    S -->|คำขอเข้าสู่ระบบ| P11
    P11 -->|คำขอ OAuth| G
    G -->|ข้อมูลยืนยันตัวตน| P11
    P11 -->|ข้อมูลผู้ใช้ที่ยืนยันแล้ว| P12
    D1 -->|บัญชีผู้ใช้และสถานะปัจจุบัน| P12
    P12 -->|บัญชีใหม่หรือข้อมูลบัญชีที่แก้ไข| D1
    P12 -->|บัญชีที่ตรวจสอบแล้ว| P13
    A -->|ข้อมูลบทบาทที่ต้องกำหนด| P13
    D1 -->|บทบาทปัจจุบันของผู้ใช้| P13
    P13 -->|บทบาทที่กำหนดหรือแก้ไข| D1
    P13 -->|ผลเข้าสู่ระบบ สถานะบัญชี และสิทธิ์| A
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์| T
    P13 -->|ผลเข้าสู่ระบบและสิทธิ์| S
```

### 4.2 Level 2 ของ Process 2.0 — จัดการรายวิชาและกลุ่มเรียน

```mermaid
flowchart LR
    A[Admin]
    T[Teacher]
    D1[(D1 บัญชีและบทบาท)]
    D2[(D2 รายวิชาและกลุ่มเรียน)]
    P21(2.1 จัดการข้อมูลรายวิชา)
    P22(2.2 จัดการข้อมูลกลุ่มเรียน)
    P23(2.3 มอบหมายผู้สอนและลงทะเบียนผู้เรียน)

    A -->|ข้อมูลรายวิชา| P21
    D2 -->|รายวิชาปัจจุบัน| P21
    P21 -->|ข้อมูลรายวิชาที่เพิ่มหรือแก้ไข| D2
    P21 -->|ผลจัดการรายวิชา| A
    T -->|ข้อมูลกลุ่มเรียน| P22
    D2 -->|รายวิชาและกลุ่มเรียนปัจจุบัน| P22
    P22 -->|ข้อมูลกลุ่มเรียนที่เพิ่มหรือแก้ไข| D2
    P22 -->|ข้อมูลกลุ่มเรียนสำหรับกำหนด roster| P23
    T -->|คำขอมอบหมายผู้สอนและลงทะเบียนผู้เรียน| P23
    D1 -->|บัญชีผู้สอนและผู้เรียน| P23
    P23 -->|ผู้สอนประจำกลุ่มและสถานะ enrollment| D2
    D2 -->|รายชื่อผู้เรียนและสถานะ enrollment| P23
    P23 -->|รายชื่อและสถานะกลุ่มเรียน| T
```

### 4.3 Level 2 ของ Process 3.0 — จัดการคลังโจทย์

```mermaid
flowchart LR
    T[Teacher]
    D1[(D1 บัญชีและบทบาท)]
    D3[(D3 คลังโจทย์และ test cases)]
    P31(3.1 สร้างและแก้ไขข้อมูลโจทย์)
    P32(3.2 สร้างเวอร์ชันและกำหนดรูปแบบการรัน)
    P33(3.3 จัดการ test cases และเผยแพร่เวอร์ชัน)

    T -->|โจทย์และหมวดหมู่| P31
    D1 -->|ข้อมูลผู้สร้าง| P31
    P31 -->|ข้อมูลโจทย์| D3
    D3 -->|โจทย์ปัจจุบัน| P32
    T -->|statement constraints และตัวอย่าง| P32
    P32 -->|เวอร์ชัน ภาษา และไลบรารี| D3
    D3 -->|เวอร์ชันโจทย์| P33
    T -->|ข้อมูล test case และคำสั่งเผยแพร่| P33
    P33 -->|test cases และสถานะเผยแพร่| D3
    P33 -->|รายละเอียดและสถานะโจทย์| T
```

### 4.4 Level 2 ของ Process 4.0 — จัดเตรียมและกำหนดการสอบ

```mermaid
flowchart LR
    T[Teacher]
    D1[(D1 บัญชีและบทบาท)]
    D2[(D2 รายวิชาและกลุ่มเรียน)]
    D3[(D3 คลังโจทย์และ test cases)]
    D4[(D4 การสอบและผู้เข้าสอบ)]
    P41(4.1 กำหนดชื่อสอบและช่วงเวลา)
    P42(4.2 เลือกกลุ่มเรียนและจัดรายชื่อผู้เข้าสอบ)
    P43(4.3 เลือกโจทย์ คะแนน และลำดับข้อ)
    P44(4.4 ตรวจสอบและบันทึกการสอบ)

    T -->|ชื่อสอบ คำอธิบาย และช่วงเวลา| P41
    D1 -->|บัญชีผู้สร้าง| P41
    P41 -->|รายละเอียดการสอบ| P44
    T -->|กลุ่มเรียนหรือรายชื่อผู้เข้าสอบ| P42
    D2 -->|กลุ่มเรียน ผู้สอน และรายชื่อนักศึกษา| P42
    P42 -->|กลุ่มเรียนและรายชื่อผู้มีสิทธิ์| P44
    T -->|โจทย์ คะแนน และลำดับข้อ| P43
    D3 -->|โจทย์เวอร์ชันที่เผยแพร่| P43
    P43 -->|รายการโจทย์สอบและคะแนนเต็ม| P44
    P44 -->|ข้อสอบและรายชื่อผู้เข้าสอบ| D4
    D4 -->|สถานะการสอบและผู้มีสิทธิ์| P44
    P44 -->|สถานะสอบและรายชื่อผู้มีสิทธิ์| T
```

### 4.5 Level 2 ของ Process 5.0 — ดำเนินการสอบและรับคำตอบ

```mermaid
flowchart LR
    S[Student]
    R[Docker Code Runner]
    D1[(D1 บัญชีและบทบาท)]
    D3[(D3 คลังโจทย์และ test cases)]
    D4[(D4 การสอบและผู้เข้าสอบ)]
    D5[(D5 คำตอบและผลรัน)]
    P51(5.1 ตรวจสถานะสอบและสิทธิ์ผู้สอบ)
    P52(5.2 แสดงข้อสอบและโจทย์ที่เปิดเผย)
    P53(5.3 รับและบันทึกซอร์สโค้ด)
    P54(5.4 ส่งงานรันและบันทึกผลทดสอบ)

    S -->|คำขอเข้าสอบ| P51
    D1 -->|บัญชีผู้สอบ| P51
    D4 -->|ช่วงเวลาสอบและสถานะสิทธิ์| P51
    P51 -->|สถานะการเข้าสอบ| S
    P51 -->|สิทธิ์และข้อสอบที่เปิดได้| P52
    D4 -->|รายการโจทย์ คะแนน และลำดับข้อ| P52
    D3 -->|statement ตัวอย่าง และภาษาที่อนุญาต| P52
    P52 -->|โจทย์ที่เปิดเผย| S
    S -->|ซอร์สโค้ด ภาษา และข้อสอบที่เลือก| P53
    D5 -->|สถานะและเลข attempt ล่าสุด| P53
    P53 -->|submission และ attempt| D5
    P53 -->|ข้อมูล submission สำหรับประมวลผล| P54
    D3 -->|hidden/public test cases และข้อกำหนดการรัน| P54
    P54 -->|ซอร์สโค้ด ภาษา และ test cases| R
    R -->|ผล compile/run และ verdict ราย test case| P54
    P54 -->|ผลตรวจราย test case และสถานะ submission| D5
    P54 -->|สถานะรับคำตอบและผลตรวจ| S
```

### 4.6 Level 2 ของ Process 6.0 — ตรวจประเมินและประกาศผล

```mermaid
flowchart LR
    T[Teacher]
    S[Student]
    L[AI Evaluation Service]
    D3[(D3 คลังโจทย์และเกณฑ์ประเมิน)]
    D4[(D4 การสอบและสถานะเผยแพร่)]
    D5[(D5 คำตอบและผลรัน)]
    D6[(D6 ผลประเมินและคะแนน)]
    P61(6.1 รวบรวมผลทดสอบของคำตอบ)
    P62(6.2 ประเมินคุณภาพคำตอบ)
    P63(6.3 คำนวณคะแนนรายข้อและคะแนนรวม)
    P64(6.4 ตรวจทานและประกาศผล)

    D5 -->|ซอร์สโค้ด submission และผล verdict| P61
    D3 -->|น้ำหนักคะแนนและเกณฑ์ test case| P61
    P61 -->|หลักฐานคำตอบและผลทดสอบ| P62
    P61 -->|คะแนนจาก test cases| P63
    D3 -->|statement และ semantic threshold| P62
    P62 -->|ซอร์สโค้ด หลักฐาน และเกณฑ์ประเมิน| L
    L -->|algorithm pass quality score และ feedback| P62
    P62 -->|ผลประเมินและ rubric result| D6
    P62 -->|คะแนนคุณภาพและ feedback| P63
    D4 -->|คะแนนเต็มและสถานะการสอบ| P63
    P63 -->|คะแนน test case คะแนนคุณภาพ และคะแนนรวม| D6
    P63 -->|คะแนนรอตรวจทาน| P64
    T -->|คำสั่งตรวจทานหรือประกาศผล| P64
    D6 -->|คะแนนและ feedback| P64
    D4 -->|สถานะเผยแพร่ผล| P64
    P64 -->|เวลาประกาศผลและสถานะสอบ| D4
    P64 -->|คะแนนและ feedback ที่ประกาศแล้ว| S
    P64 -->|สรุปคะแนนและสถานะประกาศผล| T
```

## 5. Data Dictionary

### 5.1 External Entity Description

| ID | External Entity | รายละเอียด | Data Flow จาก Entity เข้า IPASS | Data Flow จาก IPASS ไป Entity |
|---|---|---|---|---|
| E1 | Admin | ผู้ดูแลบัญชี บทบาท รายวิชา และตรวจสอบกิจกรรม | คำขอเข้าสู่ระบบ ข้อมูลบัญชี/บทบาท ข้อมูลรายวิชา เงื่อนไขค้น audit | ผลเข้าสู่ระบบ ผลจัดการบัญชีและรายวิชา สถานะสิทธิ์ ประวัติกิจกรรม |
| E2 | Teacher | ผู้สอนที่จัดการชั้นเรียน โจทย์ การสอบ และผล | ข้อมูลกลุ่มเรียน โจทย์ เวอร์ชัน test cases รายละเอียดสอบ คำสั่งประกาศผล | รายชื่อผู้เรียน สถานะโจทย์/สอบ ผู้เข้าสอบ คะแนนและ feedback |
| E3 | Student | ผู้เข้าสอบและส่งคำตอบ | คำขอเข้าสู่ระบบ คำขอเข้าสอบ ซอร์สโค้ด ภาษา | ผลเข้าสู่ระบบ สิทธิ์สอบ โจทย์ที่เปิดเผย สถานะส่ง คะแนนที่ประกาศ |
| E4 | Google Identity Provider | บริการยืนยันตัวตน Google ภายนอก | token/ข้อมูลยืนยันตัวตน เช่น Google subject และ email | คำขอ OAuth จาก IPASS |
| E5 | Docker Code Runner | บริการแยกสำหรับ compile/run โค้ดและตรวจ test cases | ผล compile/run, verdict, stdout/stderr, exit code, runtime และ memory | ซอร์สโค้ด ภาษา runtime และ test cases |
| E6 | AI Evaluation Service | บริการประเมินคุณภาพคำตอบจาก rubric | algorithm pass, quality score, rubric result และ feedback | ซอร์สโค้ด ผลทดสอบ statement และเกณฑ์ประเมิน |

### 5.2 Data Store Description

| ID | Data Store | ตารางใน schema | โครงสร้างข้อมูลหลัก |
|---|---|---|---|
| D1 | บัญชีและบทบาท | `app_users`, `roles`, `user_roles` | ผู้ใช้: `id`, `student_no`, `email`, `email_verified_at`, `google_sub`, `full_name`, `status`, `created_at`, `updated_at`, `last_login_at`; บทบาท: `name`; การกำหนดบทบาท: `user_id`, `role_name`, `assigned_by`, `assigned_at` |
| D2 | รายวิชาและกลุ่มเรียน | `courses`, `course_sections`, `section_teachers`, `enrollments` | รายวิชา: `course_code`, `title`, `description`, `created_by`; กลุ่มเรียน: `course_id`, `section_code`, `academic_year`, `semester`; ผู้สอนประจำกลุ่ม: `section_id`, `teacher_id`; การลงทะเบียน: `section_id`, `student_id`, `status`, `joined_at` |
| D3 | คลังโจทย์และ test cases | `problems`, `problem_versions`, `problem_version_languages`, `problem_allowed_libraries`, `test_cases` | โจทย์: `title`, `category`, `status`, `created_by`; เวอร์ชัน: `version_no`, `statement`, `constraints_text`, `input_description`, `output_description`, `examples`, `library_policy`, `semantic_threshold`, `status`; ภาษา/runtime และไลบรารี; test case: `input_data`, `expected_output`, `visibility`, `required`, `score_weight`, `order_no` |
| D4 | การสอบและผู้เข้าสอบ | `exams`, `exam_sections`, `exam_participants`, `exam_problems` | การสอบ: `title`, `description`, `opens_at`, `closes_at`, `status`, `allow_past_review`, `leaderboard_enabled`, `room_code_hash`, `results_published_at`; กลุ่มเรียนที่สอบ; ผู้เข้าสอบและสถานะ; โจทย์ คะแนน `points`, `quality_points`, `order_no` |
| D5 | คำตอบและผลรัน | `submissions`, `submission_test_results` | submission: `exam_id`, `exam_participant_id`, `exam_problem_id`, `problem_version_id`, `attempt_no`, `source_code`, `language`, `runtime_version`, `status`, `submitted_at`, `graded_at`; ผลราย test case: `test_case_id`, `verdict`, `passed`, `exact_match`, `semantic_score`, `stdout`, `stderr`, `exit_code`, `runtime_ms`, `memory_kb`, `checked_at` |
| D6 | ผลประเมินและคะแนน | `submission_assessments`, `exam_problem_results` | AI assessment: `algorithm_pass`, `quality_score`, `rubric_result`, `feedback`, `model_id`, `prompt_version`, `evaluated_at`; คะแนนรายข้อ: `selected_submission_id`, `testcase_score`, `quality_score`, `final_score`, `is_pass`, `graded_at` |
| D7 | ประวัติเหตุการณ์ | `audit_events` | `actor_user_id`, `action`, `entity_type`, `entity_id`, `details`, `occurred_at` |

### 5.3 Data Flow Description and Data Structure

| ชื่อ Data Flow | Source | Destination | โครงสร้างข้อมูล |
|---|---|---|---|
| คำขอเข้าสู่ระบบ | Admin / Teacher / Student | Process 1.0 | OAuth authorization request และข้อมูลผู้ใช้ที่จำเป็นสำหรับเริ่ม login |
| คำขอ OAuth | Process 1.0 | Google Identity Provider | OAuth client request และ redirect/callback context |
| ข้อมูลยืนยันตัวตน | Google Identity Provider | Process 1.0 | Google subject (`sub`), email, สถานะ email verified และ ID token |
| ข้อมูลบัญชีและบทบาท | Admin | Process 1.0 | `email`, `student_no`, `full_name`, `status`, role ที่กำหนด และผู้กำหนดบทบาท |
| ผลเข้าสู่ระบบ สถานะบัญชี และสิทธิ์ | Process 1.0 | Admin / Teacher / Student | ผลตรวจสถานะบัญชีและ role ที่ผูกกับผู้ใช้ |
| บัญชีผู้ใช้และบทบาทปัจจุบัน | Data Store D1 | Process 1.0 | ผู้ใช้ที่ค้นด้วย email/Google subject, account status และ role ที่กำหนด |
| บัญชีและบทบาทที่สร้างหรือแก้ไข | Process 1.0 | Data Store D1 | ฟิลด์บัญชีผู้ใช้และการกำหนด role ที่บันทึก |
| ข้อมูลรายวิชา | Admin | Process 2.0 | `course_code`, `title`, `description` |
| ข้อมูลกลุ่มเรียนและผู้สอน | Teacher | Process 2.0 | `course_id`, `section_code`, `academic_year`, `semester`, ผู้สอนที่มอบหมาย |
| ข้อมูลผู้เรียนสำหรับลงทะเบียน | Teacher | Process 2.0 | ผู้เรียน/student number และกลุ่มเรียนที่ลงทะเบียน |
| ผลจัดการรายวิชา | Process 2.0 | Admin | รายวิชาและสถานะการบันทึก |
| รายชื่อและสถานะกลุ่มเรียน | Process 2.0 | Teacher | ผู้สอน ผู้เรียน student number ชื่อ email และสถานะ enrollment |
| ข้อมูลบัญชีสำหรับผูกกับรายวิชา | Data Store D1 | Process 2.0 | รหัสผู้ใช้ ชื่อ email และบทบาท teacher/student |
| ข้อมูลรายวิชาและกลุ่มเรียน | Data Store D2 | Process 2.0 | รหัส/ชื่อรายวิชา กลุ่มเรียน ปีการศึกษา ภาคเรียน ผู้สอน และ roster |
| รายวิชา กลุ่มเรียน ผู้สอน และการลงทะเบียนที่เปลี่ยนแปลง | Process 2.0 | Data Store D2 | ข้อมูล course, section, teacher assignment และ enrollment ที่เพิ่ม/แก้สถานะ |
| ข้อมูลโจทย์ เวอร์ชัน และข้อกำหนด | Teacher | Process 3.0 | ชื่อ หมวด statement constraints input/output description examples ภาษา runtime และไลบรารี |
| ข้อมูล test case | Teacher | Process 3.0 | `input_data`, `expected_output`, `visibility`, `required`, `score_weight`, `order_no` |
| ข้อมูลผู้สร้างโจทย์ | Data Store D1 | Process 3.0 | `app_users.id` และชื่อผู้สร้าง |
| โจทย์และเวอร์ชันที่บันทึก | Data Store D3 | Process 3.0 | โจทย์ เวอร์ชัน สถานะ ภาษา runtime ไลบรารี และ test cases |
| โจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases ที่บันทึก | Process 3.0 | Data Store D3 | ข้อมูลโจทย์/เวอร์ชัน การอนุญาตภาษา/ไลบรารี และ test case ที่สร้างหรือแก้ไข |
| รายละเอียดและสถานะโจทย์ | Process 3.0 | Teacher | รายละเอียดเวอร์ชัน test cases ที่กำหนด และสถานะ draft/published/archived |
| รายละเอียดและกำหนดการสอบ | Teacher | Process 4.0 | ชื่อ คำอธิบาย เวลาเปิด/ปิด และนโยบายสอบ |
| กลุ่มเป้าหมายและรายชื่อผู้เข้าสอบ | Teacher | Process 4.0 | `section_id`, รายชื่อนักศึกษา หรือการเพิ่ม/ถอนผู้เข้าสอบ |
| รายการโจทย์สอบ คะแนน และลำดับ | Teacher | Process 4.0 | problem version, `points`, `quality_points`, `order_no` |
| ข้อมูลกลุ่มเรียนและสมาชิก | Data Store D2 | Process 4.0 | รายวิชา กลุ่มเรียน ผู้สอน roster และสถานะ enrollment |
| โจทย์ที่เผยแพร่ | Data Store D3 | Process 4.0 | โจทย์ เวอร์ชัน ภาษาและสถานะเผยแพร่ |
| ข้อสอบ ผู้เข้าสอบ และคะแนนเต็ม | Data Store D4 | Process 4.0 | กำหนดการสอบ exam sections participants และ exam problems |
| กำหนดการ กลุ่มเป้าหมาย ผู้เข้าสอบ และโจทย์สอบ | Process 4.0 | Data Store D4 | `exams`, `exam_sections`, `exam_participants`, `exam_problems` ที่สร้างหรือแก้ไข |
| สถานะสอบและรายชื่อผู้มีสิทธิ์ | Process 4.0 | Teacher | สถานะสอบ ช่วงเวลา และผู้เข้าสอบ eligible/withdrawn |
| คำขอเข้าสอบ | Student | Process 5.0 | ผู้ใช้ exam id เวลา และคำขอเปิดข้อสอบ |
| โจทย์ที่เปิดเผยและสถานะการส่ง | Process 5.0 | Student | statement, constraints, input/output description, examples, public test data, ภาษาที่อนุญาต และสถานะ submission; ไม่มี hidden test data |
| ซอร์สโค้ดที่ส่ง | Student | Process 5.0 | exam, participant, exam problem, source code, language และ runtime version |
| ข้อมูลบัญชีและผู้สอบ | Data Store D1 | Process 5.0 | user id, student number, email, ชื่อและสถานะบัญชี |
| ตารางสอบ สิทธิ์ และโจทย์สอบ | Data Store D4 | Process 5.0 | opens/closes time, exam status, participant status, problem version และลำดับข้อ |
| ข้อกำหนดโจทย์และ test cases | Data Store D3 | Process 5.0 | statement, allowed language/runtime และ test case ตาม visibility |
| สถานะ/ประวัติ attempt | Data Store D5 | Process 5.0 | submission id, attempt number, เวลาส่ง และสถานะ |
| Submission และผลตรวจราย test case | Process 5.0 | Data Store D5 | submission, attempt, verdict, passed, output/error และ runtime/memory ที่วัดได้ |
| งานประมวลผลโค้ด | Process 5.0 | Docker Code Runner | source code, language/runtime, test case input/expected output และข้อกำหนด runtime |
| ผลการประมวลผล | Docker Code Runner | Process 5.0 | verdict, passed, exact match, stdout, stderr, exit code, runtime, memory และเวลาตรวจ |
| Submission และผลตรวจราย test case | Process 5.0 | Data Store D5 | submission/attempt และผลทดสอบที่คืนจาก runner |
| คำสั่งตรวจทานหรือประกาศผล | Teacher | Process 6.0 | exam id, คำสั่ง review/publish และสถานะอนุมัติของผู้สอน |
| คำตอบและผลทดสอบ | Data Store D5 | Process 6.0 | source code, attempts, verdict, pass, exact match, stdout/stderr และ runtime/memory ที่ตรวจวัดได้ |
| เกณฑ์และคะแนน test cases | Data Store D3 | Process 6.0 | expected output, visibility, required, score weight และ semantic threshold |
| คะแนนเต็มและสถานะเผยแพร่ | Data Store D4 | Process 6.0 | exam problem points, quality points, exam status และ `results_published_at` |
| หลักฐานและเกณฑ์ประเมิน | Process 6.0 | AI Evaluation Service | source code, problem statement, ผล test case, semantic threshold และ rubric/context |
| ผลประเมินคุณภาพ | AI Evaluation Service | Process 6.0 | algorithm pass, quality score, rubric result, feedback, model id และ prompt version |
| ผลประเมินและคะแนนที่บันทึก | Process 6.0 | Data Store D6 | assessment, testcase score, quality score, final score, pass status และเวลาประเมิน |
| ผลประเมินเดิมและคะแนน | Data Store D6 | Process 6.0 | assessment, คะแนนที่คำนวณแล้ว และ submission ที่เลือก |
| ผลประเมินและคะแนนรายข้อ | Process 6.0 | Data Store D6 | assessment, testcase score, quality score, final score, pass status และเวลา |
| สถานะและเวลาประกาศผล | Process 6.0 | Data Store D4 | exam status และ `results_published_at` |
| คะแนนและ feedback | Process 6.0 | Teacher | คะแนนรายข้อ/รวม ผลผ่าน feedback และสถานะประกาศ |
| คะแนนและ feedback ที่ประกาศแล้ว | Process 6.0 | Student | คะแนนที่อนุญาตให้เห็น ผลผ่าน และ feedback ตามนโยบายสอบ |
| เหตุการณ์ตรวจสอบ | Process 1.0–6.0 | Process 7.0 | actor, action, entity type/id, details และ occurred at |
| เงื่อนไขค้นประวัติ | Admin | Process 7.0 | ผู้กระทำ ประเภท entity/entity id และช่วงเวลาที่ต้องการค้น |
| เหตุการณ์ที่จัดรูปแบบแล้ว | Process 7.0 | Data Store D7 | actor user id, action, entity type/id, details และ occurred at |
| ประวัติเหตุการณ์ตามเงื่อนไขค้น | Data Store D7 | Process 7.0 | audit events ที่ตรงกับเงื่อนไขผู้กระทำ entity และช่วงเวลา |
| ประวัติกิจกรรม | Process 7.0 | Admin | รายการ audit event ตามเงื่อนไขค้น |

#### Data Flow เพิ่มเติมภายใน Level 2

ตารางนี้แสดงเฉพาะข้อมูลที่ไหลระหว่าง subprocess ซึ่งเกิดจากการแตก process แม่; เส้นขอบเขตไปยัง External Entity และ Data Store อธิบายไว้ในตาราง Data Flow หลักด้านบน

| ชื่อ Data Flow | Source | Destination | โครงสร้างข้อมูล |
|---|---|---|---|
| ข้อมูลยืนยันตัวตนที่ตรวจแล้ว | 1.1 | 1.2 | Google subject, email, email verified และผลตรวจ token |
| บัญชีผู้ใช้ที่ตรวจสอบแล้ว | 1.2 | 1.3 | user id, account status และข้อมูลบัญชี |
| ข้อมูลกลุ่มเรียนสำหรับจัด roster | 2.2 | 2.3 | section id, course id, section code และปี/ภาคเรียน |
| รายละเอียดสอบที่ตรวจสอบเบื้องต้น | 4.1 | 4.4 | ชื่อ คำอธิบาย เวลาเปิด/ปิด และนโยบายสอบ |
| กลุ่มเรียนและรายชื่อผู้มีสิทธิ์ | 4.2 | 4.4 | section id และ student ids พร้อมสถานะผู้เข้าสอบ |
| รายการโจทย์สอบ คะแนน และลำดับข้อ | 4.3 | 4.4 | problem version ids, points, quality points และ order number |
| สิทธิ์และข้อสอบที่เปิดได้ | 5.1 | 5.2 | exam id, participant eligibility และช่วงเวลาสอบ |
| ข้อมูล submission สำหรับประมวลผล | 5.3 | 5.4 | submission id, attempt, source code, language และ runtime version |
| หลักฐานคำตอบและผลทดสอบ | 6.1 | 6.2 | source code, test case verdicts, output comparisons และผลคะแนนทดสอบ |
| คะแนนจาก test cases | 6.1 | 6.3 | คะแนนถ่วงน้ำหนักจากผล test cases ที่ผ่าน |
| คะแนนคุณภาพและ feedback | 6.2 | 6.3 | algorithm pass, quality score และ feedback |
| คะแนนรอตรวจทาน | 6.3 | 6.4 | คะแนนรายข้อ/รวม สถานะผ่าน และ feedback |

### 5.4 Process Description (Process Specification)

| ID / Process | รายละเอียดการทำงาน | Input หลัก | Output หลัก |
|---|---|---|---|
| 1.0 จัดการบัญชีและสิทธิ์ | รับคำขอเข้าสู่ระบบผ่าน Google, จับคู่/สร้างบัญชีผู้ใช้, ตรวจสถานะ และอ่าน/กำหนด role | OAuth request, verified identity, account/role data | ผลยืนยันตัวตน บัญชี และสิทธิ์ |
| 2.0 จัดการรายวิชาและกลุ่มเรียน | เพิ่ม/แก้ไขรายวิชาและกลุ่มเรียน, มอบหมายผู้สอน, ลงทะเบียนหรือเปลี่ยนสถานะผู้เรียน | ข้อมูลรายวิชา กลุ่มเรียน และบัญชี | รายวิชา กลุ่มเรียน ผู้สอน และ roster |
| 3.0 จัดการคลังโจทย์ | สร้างโจทย์และเวอร์ชัน, กำหนด statement/constraints/language/library, เพิ่ม test cases และเปลี่ยนสถานะเผยแพร่ | ข้อมูลโจทย์ เวอร์ชัน ภาษา ไลบรารี และ test cases | โจทย์ที่บันทึกและสถานะเผยแพร่ |
| 4.0 จัดเตรียมและกำหนดการสอบ | กำหนดช่วงสอบและนโยบาย, เลือกกลุ่ม/ผู้เข้าสอบ, เลือก problem versions พร้อมคะแนนและลำดับ แล้วบันทึก | ข้อมูลสอบ กลุ่มเรียน roster และโจทย์ที่เผยแพร่ | ข้อสอบ ตารางสอบ และรายชื่อผู้มีสิทธิ์ |
| 5.0 ดำเนินการสอบและรับคำตอบ | ตรวจเวลาและสิทธิ์, แสดงโจทย์ที่เปิดเผย, บันทึก attempt, ส่งโค้ดให้ runner และบันทึกผลรัน | คำขอเข้าสอบ ซอร์สโค้ด ภาษา และข้อกำหนดโจทย์ | โจทย์ สถานะ submission และผล test cases |
| 6.0 ตรวจประเมินและประกาศผล | รวบรวมผล test cases, ประเมินคุณภาพ, คำนวณคะแนนรายข้อ/รวม, ให้ผู้สอนตรวจทานและประกาศผล | submission ผลรัน เกณฑ์ คะแนนเต็ม และคำสั่งผู้สอน | ผลประเมิน คะแนน และผลสอบที่ประกาศ |
| 7.0 บันทึกและค้นประวัติเหตุการณ์ | รับ event จาก process หลักและบันทึก; ให้ Admin ค้นตามผู้กระทำ entity และช่วงเวลา | audit event และ search criteria | audit trail และรายการผลค้น |

#### Process Specification ของ Level 2

| ID / Process | Input หลัก | Output หลัก |
|---|---|---|
| 1.1 ยืนยันตัวตนผ่าน Google | คำขอเข้าสู่ระบบจากผู้ใช้ | คำขอ OAuth และข้อมูลยืนยันตัวตน |
| 1.2 ตรวจสอบและจัดการบัญชีผู้ใช้ | ข้อมูล Google ที่ยืนยันแล้วและบัญชีปัจจุบัน | บัญชีใหม่/ที่แก้ไขและบัญชีที่ตรวจสอบแล้ว |
| 1.3 กำหนดและตรวจสอบบทบาท | บัญชีที่ตรวจสอบแล้วและคำสั่งกำหนด role | role ที่บันทึกและผลเข้าสู่ระบบ/สิทธิ์ |
| 2.1 จัดการข้อมูลรายวิชา | ข้อมูลรายวิชาและข้อมูลเดิม | รายวิชาที่บันทึกและผลการจัดการ |
| 2.2 จัดการข้อมูลกลุ่มเรียน | ข้อมูลกลุ่มเรียนและรายวิชาปัจจุบัน | กลุ่มเรียนที่บันทึกและข้อมูลสำหรับทำ roster |
| 2.3 มอบหมายผู้สอนและลงทะเบียนผู้เรียน | กลุ่มเรียน บัญชีผู้ใช้ และคำขอมอบหมาย/ลงทะเบียน | section teachers, enrollments และ roster |
| 3.1 สร้างและแก้ไขข้อมูลโจทย์ | ชื่อ หมวดหมู่ และข้อมูลผู้สร้าง | ระเบียนโจทย์ |
| 3.2 สร้างเวอร์ชันและกำหนดรูปแบบการรัน | statement, constraints, examples, language และ libraries | problem version และข้อกำหนด runtime |
| 3.3 จัดการ test cases และเผยแพร่เวอร์ชัน | test cases และคำสั่งเผยแพร่ | test cases ที่บันทึกและสถานะโจทย์ |
| 4.1 กำหนดชื่อสอบและช่วงเวลา | ชื่อ คำอธิบาย เวลา และผู้สร้าง | รายละเอียดสอบเบื้องต้น |
| 4.2 เลือกกลุ่มเรียนและจัดรายชื่อผู้เข้าสอบ | กลุ่มเรียน roster และรายชื่อเพิ่มเติม/ถอน | กลุ่มเป้าหมายและรายชื่อผู้มีสิทธิ์ |
| 4.3 เลือกโจทย์ คะแนน และลำดับข้อ | problem versions, points และ order | รายการโจทย์และคะแนนเต็ม |
| 4.4 ตรวจสอบและบันทึกการสอบ | รายละเอียดสอบ กลุ่ม/ผู้สอบ และโจทย์ | การสอบที่บันทึกและสถานะสอบ |
| 5.1 ตรวจสถานะสอบและสิทธิ์ผู้สอบ | คำขอเข้าสอบ บัญชี เวลา และสิทธิ์ | สถานะเข้าสอบและข้อสอบที่เปิดได้ |
| 5.2 แสดงข้อสอบและโจทย์ที่เปิดเผย | สิทธิ์สอบ รายการโจทย์ และข้อมูล public | ข้อสอบและโจทย์ที่เปิดเผยแก่ผู้สอบ |
| 5.3 รับและบันทึกซอร์สโค้ด | ซอร์สโค้ด ภาษา ข้อสอบ และประวัติ attempt | submission ใหม่และข้อมูลสำหรับ runner |
| 5.4 ส่งงานรันและบันทึกผลทดสอบ | submission และ test cases | ผล compile/run และผลทดสอบที่บันทึก |
| 6.1 รวบรวมผลทดสอบของคำตอบ | submission, test verdicts และน้ำหนักคะแนน | หลักฐานสำหรับ AI และคะแนน test cases |
| 6.2 ประเมินคุณภาพคำตอบ | ซอร์สโค้ด statement หลักฐาน และ semantic threshold | algorithm pass, quality score และ feedback |
| 6.3 คำนวณคะแนนรายข้อและคะแนนรวม | คะแนน test cases, quality score และคะแนนเต็ม | คะแนนร่างรายข้อ/รวมและสถานะผ่าน |
| 6.4 ตรวจทานและประกาศผล | คะแนนร่าง คำสั่งผู้สอน และสถานะเผยแพร่ | ผลสอบที่เผยแพร่และเวลาประกาศ |

## 6. ข้อสมมติที่ต้องยืนยันกับกติกาจริง

- ใช้การเข้าสู่ระบบ Google ตาม schema ที่มี `google_sub`; schema ไม่มี password field
- ผู้มีสิทธิ์สอบตรวจจาก `exam_participants`; `exam_sections` ใช้กำหนดกลุ่มเรียนเป้าหมาย
- `test_cases.visibility` แยกข้อมูลที่แสดงต่อผู้สอบกับ hidden test cases; hidden test cases ส่งไปยัง Runner ไม่ส่งให้ Student
- ผลประเมินโดย AI แสดงเป็นบริการภายนอกเชิงตรรกะ เพราะ schema เก็บ `model_id`, `prompt_version`, `quality_score` และ feedback แต่การ deploy จริงอาจเป็น service ภายใน
- schema มีผล `runtime_ms` และ `memory_kb` ที่คืนจากการรัน แต่ไม่มี `time_limit_ms` หรือ `memory_limit_mb` ในโจทย์; DFD จึงไม่กำหนดเพดานดังกล่าวใน Data Store
- Data Store D1–D7 เป็นกลุ่มเชิงตรรกะสำหรับทำ DFD; แต่ละกลุ่มระบุตารางจริงไว้แล้ว ไม่ใช่ตารางใหม่
