-- ============================================================================
-- IPASS credential login by student number
--
-- The redesigned sign-in form asks for a student number, so the same function
-- now accepts either a student_no or an email address as the identifier.
-- ============================================================================

drop function if exists public.ipass_login(text, text);

create or replace function public.ipass_login(
    p_identifier text,
    p_password text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_user public.users;
    v_role text;
    v_identifier text := btrim(coalesce(p_identifier, ''));
begin
    if v_identifier = '' then
        return null;
    end if;

    select * into v_user
    from public.users
    where email = lower(v_identifier) or student_no = v_identifier
    order by (email = lower(v_identifier)) desc
    limit 1;

    if v_user.user_id is null or v_user.password_hash is null then
        return null;
    end if;

    if extensions.crypt(coalesce(p_password, ''), v_user.password_hash) <> v_user.password_hash then
        return null;
    end if;

    if v_user.status <> 'ACTIVE' then
        raise exception 'account_suspended';
    end if;

    select role_name into v_role from public.roles where role_id = v_user.role_id;

    update public.users
    set last_login_at = now(), updated_at = now()
    where user_id = v_user.user_id;

    return jsonb_build_object(
        'user_id', v_user.user_id,
        'email', v_user.email,
        'fullname', v_user.fullname,
        'student_no', v_user.student_no,
        'role', v_role,
        'status', v_user.status
    );
end;
$$;

revoke all on function public.ipass_login(text, text) from public;
grant execute on function public.ipass_login(text, text) to anon, authenticated;

notify pgrst, 'reload schema';
