/**
 * สคริปต์สร้างไฟล์ SQL สำหรับติดตั้งระบบห้องเรียนบน Supabase
 * โดยแฮชค่า proof จาก NEXTAUTH_SECRET ก่อนฝังลง SQL เพื่อไม่ให้ secret ตัวจริงถูกเขียนลงไฟล์
 */
/* eslint-disable @typescript-eslint/no-require-imports */
const { createHash, createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { loadEnvConfig } = require("@next/env");

loadEnvConfig(process.cwd(), true);

const secretKey = process.env.NEXTAUTH_SECRET;
if (!secretKey) {
  throw new Error("NEXTAUTH_SECRET is required");
}

// คำนวณ SHA-256 ของ server proof เพื่อเก็บเป็นค่าตรวจสอบฝั่ง PostgreSQL
const serverProof = createHmac("sha256", secretKey)
  .update("ipass:classroom:v1")
  .digest("hex");
const serverProofHash = createHash("sha256").update(serverProof).digest("hex");

// 1. สร้างไฟล์ 0005_classroom_rpc.local.sql จาก template
const rpcTemplate = fs.readFileSync(
  path.join(__dirname, "classroom_rpc.sql.in"),
  "utf8",
);
const rpcOutputFile = path.join(__dirname, "0005_classroom_rpc.local.sql");
const rpcSql = rpcTemplate.replace("__SERVER_HASH__", serverProofHash);
fs.writeFileSync(rpcOutputFile, rpcSql);
console.log("Prepared", rpcOutputFile);

// 2. สร้างไฟล์ RUN_ONCE.local.sql สำหรับรันครั้งเดียว (ตรวจสคีมาก่อน และรัน 0004 อัตโนมัติหากยังเป็นฐาน 13 ตาราง)
const preflightCheckSql = fs
  .readFileSync(path.join(__dirname, "check_classroom.sql"), "utf8")
  .trim()
  .replace(/;$/, "");

// ป้องกันการลบแถวซ้ำใน problem_libraries อัตโนมัติโดยไม่ให้เจ้าของฐานข้อมูลตรวจก่อน
const alignmentMigrationSql = fs
  .readFileSync(
    path.join(__dirname, "migrations", "20261215_0004_align_schema_15_tables.sql"),
    "utf8",
  )
  .replace(
    /DELETE FROM public\.problem_libraries a[\s\S]*?;/i,
    "-- Duplicate rows must be resolved by the owner.",
  );

if (/\bDELETE\s+FROM\b/i.test(alignmentMigrationSql)) {
  throw new Error("Review migration before combining");
}

const preflightInstallBlock = `
do $install$
declare
  step text;
begin
  select next_step into step
  from (
${preflightCheckSql}
  ) preflight;

  if step = 'RUN_0004_THEN_0005' then
    if exists (
      select 1
      from public.problem_libraries
      group by problem_id, library_name
      having count(*) > 1
    ) then
      raise exception 'Duplicate problem libraries. Resolve before upgrading. No rows removed.';
    end if;

    execute $alignment$
${alignmentMigrationSql}
    $alignment$;
  elsif step not in ('RUN_0005', 'RPC_INSTALLED') then
    raise exception 'Unexpected IPASS schema. Check existing migrations.';
  end if;
end $install$;
`;

const combinedSql = rpcSql.replace(
  "do $check$",
  () => `${preflightInstallBlock}do $check$`,
);

if (!combinedSql.includes("do $install$")) {
  throw new Error("Missing install marker");
}

const verificationQuery = `
select
  'CLASSROOM_READY' as result,
  has_function_privilege(
    'anon',
    'public.ipass_classroom_v1(text,bigint,text,text,jsonb)',
    'EXECUTE'
  ) as rpc_enabled;
`;

const bundleFile = path.join(__dirname, "RUN_ONCE.local.sql");
fs.writeFileSync(bundleFile, combinedSql + verificationQuery);
console.log("Prepared", bundleFile);
