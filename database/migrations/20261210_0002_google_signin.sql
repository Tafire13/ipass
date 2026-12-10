-- ============================================================================
-- IPASS Google OAuth account linking
--
-- Called from the NextAuth Google callback. Creates a STUDENT row on first
-- sign-in, links google_sub to an existing account with the same email, and
-- blocks suspended accounts. Only @msu.ac.th addresses are accepted here as a
-- second line of defence (the Next.js callback validates the same domain).
-- ============================================================================

create or replace function public.ipass_google_signin(
    p_email text,
    p_google_sub text,
    p_fullname text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_role_id integer;
    v_role text;
    v_email text := lower(btrim(coalesce(p_email, '')));
    v_sub text := nullif(btrim(coalesce(p_google_sub, '')), '');
    v_fullname text := nullif(btrim(coalesce(p_fullname, '')), '');
    v_user public.users;
begin
    if v_email !~ '^[a-z0-9._%+-]+@msu\.ac\.th$' then
        raise exception 'invalid_email';
    end if;

    if v_sub is null then
        raise exception 'missing_google_sub';
    end if;

    select * into v_user from public.users where google_sub = v_sub;

    if v_user.user_id is null then
        select * into v_user from public.users where email = v_email;
    end if;

    if v_user.user_id is null then
        select role_id into v_role_id from public.roles where role_name = 'STUDENT';

        if v_role_id is null then
            raise exception 'role_missing';
        end if;

        insert into public.users (role_id, email, google_sub, fullname, last_login_at)
        values (
            v_role_id,
            v_email,
            v_sub,
            coalesce(v_fullname, split_part(v_email, '@', 1)),
            now()
        )
        returning * into v_user;
    else
        if v_user.status <> 'ACTIVE' then
            raise exception 'account_suspended';
        end if;

        update public.users
        set google_sub = coalesce(google_sub, v_sub),
            fullname = case when btrim(fullname) = '' then coalesce(v_fullname, v_email) else fullname end,
            last_login_at = now(),
            updated_at = now()
        where user_id = v_user.user_id
        returning * into v_user;
    end if;

    select role_name into v_role from public.roles where role_id = v_user.role_id;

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

revoke all on function public.ipass_google_signin(text, text, text) from public;
grant execute on function public.ipass_google_signin(text, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
