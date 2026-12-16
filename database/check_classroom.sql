-- Read-only check for an existing IPASS project. Run in Supabase SQL Editor.
with checks as (
  select to_regclass('public.courses') is not null as courses,
         to_regclass('public.user_courses') is not null as members,
         to_regprocedure('public.ipass_login(text,text)') is not null as login_rpc,
         to_regprocedure('public.ipass_classroom_v1(text,bigint,text,text,jsonb)') is not null as classroom_rpc,
         exists(select from information_schema.columns where table_schema='public' and table_name='problems' and column_name='reference_solution') as solution,
         exists(select from information_schema.columns where table_schema='public' and table_name='user_courses' and column_name='user_course_id') as membership_id,
         exists(select from information_schema.columns where table_schema='public' and table_name='exams' and column_name='course_id' and data_type='bigint' and is_nullable='NO') as course_fk,
         exists(select from information_schema.columns where table_schema='public' and table_name='exams' and column_name='is_approved') as approval
)
select case
  when not login_rpc or not solution then 'CHECK_SCHEMA'
  when courses and members and membership_id and course_fk and approval then
    case when classroom_rpc then 'RPC_INSTALLED' else 'RUN_0005' end
  when not courses and not members and not course_fk and not approval then 'RUN_0004_THEN_0005'
  else 'CHECK_SCHEMA'
end as next_step, checks.* from checks;
