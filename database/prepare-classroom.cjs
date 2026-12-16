// Generate a deployable SQL file without writing the server credential to disk.
/* eslint-disable @typescript-eslint/no-require-imports */
const { createHash, createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
require("@next/env").loadEnvConfig(process.cwd(), true);
const key = process.env.NEXTAUTH_SECRET;
if (!key) throw Error("NEXTAUTH_SECRET is required");
const proof = createHmac("sha256", key)
  .update("ipass:classroom:v1")
  .digest("hex");
const verifier = createHash("sha256").update(proof).digest("hex");
const sql = fs.readFileSync(
  path.join(__dirname, "classroom_rpc.sql.in"),
  "utf8",
);
const file = path.join(__dirname, "0005_classroom_rpc.local.sql");
fs.writeFileSync(file, sql.replace("__SERVER_HASH__", verifier));
console.log("Prepared", file);

// Single transaction for existing IPASS installations. Avoid automatic deduplication.
const check = fs.readFileSync(path.join(__dirname, "check_classroom.sql"), "utf8").trim().replace(/;$/, "");
const migration = fs.readFileSync(
  path.join(__dirname, "migrations", "20261215_0004_align_schema_15_tables.sql"),
  "utf8",
).replace(/DELETE FROM public\.problem_libraries a[\s\S]*?;/i, "-- Duplicate rows must be resolved by the owner.");
if (/\bDELETE\s+FROM\b/i.test(migration)) throw Error("Review migration before combining");
const install = `
do $install$
declare step text;
begin
  select next_step into step from (
${check}
  ) preflight;
  if step = 'RUN_0004_THEN_0005' then
    if exists (select from public.problem_libraries group by problem_id,library_name having count(*) > 1) then
      raise exception 'Duplicate problem libraries. Resolve before upgrading. No rows removed.';
    end if;
    execute $alignment$
${migration}
    $alignment$;
  elsif step not in ('RUN_0005','RPC_INSTALLED') then
    raise exception 'Unexpected IPASS schema. Check existing migrations.';
  end if;
end $install$;
`;
const combined = fs.readFileSync(file,"utf8").replace("do $check$", () => install + "do $check$");
if (!combined.includes("do $install$")) throw Error("Missing install marker");
const bundle = path.join(__dirname, "RUN_ONCE.local.sql");
fs.writeFileSync(bundle, combined + `
select 'CLASSROOM_READY' as result,
  has_function_privilege('anon','public.ipass_classroom_v1(text,bigint,text,text,jsonb)','EXECUTE') as rpc_enabled;
`);
console.log("Prepared", bundle);
