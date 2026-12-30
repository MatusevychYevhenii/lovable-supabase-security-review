-- Four invented test users for a REAL Supabase project you own. Run it in the project's SQL editor.
-- Safe to re-run: it removes these four users (and, through foreign keys, their memberships) and adds them again.
-- No password is written here. Each user gets a long random password that nobody knows, so nobody can sign in
-- as them until you set passwords of your own.
--
-- To run http-check.ts, give each user a password from your own secret store, in the SQL editor:
--   update auth.users set encrypted_password = extensions.crypt('<a long random value>', extensions.gen_salt('bf'))
--   where email = 'anna@fernhill.example';
-- and pass the same values to http-check.ts as REVIEW_PASSWORD_ANNA, _BEN, _MIA and _EVE.
-- Keep them out of the repository, and clear that statement from the editor's history afterwards.
--
-- History: the first version of this file printed four demo passwords. On 30 December 2026 the users in the
-- real project got random passwords instead, so the values in this repository's earlier history open nothing.
-- This version of the file has not been run as a whole; its password expression ran on the real project
-- as an update that day.
do $$
declare u record;
begin
  for u in select * from (values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'anna@fernhill.example'),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'ben@fernhill.example'),
    ('b0000000-0000-4000-8000-000000000001'::uuid, 'mia@quillby.example'),
    ('e0000000-0000-4000-8000-000000000001'::uuid, 'eve@outsider.example')
  ) as t(id, email)
  loop
    delete from auth.users where id = u.id or email = u.email;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
        extensions.crypt(encode(extensions.gen_random_bytes(32), 'hex'), extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;
end $$;
