-- Four invented test users for a REAL Supabase project you own. Run it in the project's SQL editor.
-- Safe to re-run: it removes these four users (and, through foreign keys, their memberships) and adds them again.
-- The passwords are demo values on purpose, so the project must never hold real data.
-- Ran on a real Supabase project on 29 December 2026 (rows created). Signing in with these users over the API is not tested yet.
do $$
declare u record;
begin
  for u in select * from (values
    ('a0000000-0000-4000-8000-000000000001'::uuid, 'anna@fernhill.example', 'demo-anna'),
    ('a0000000-0000-4000-8000-000000000002'::uuid, 'ben@fernhill.example',  'demo-ben'),
    ('b0000000-0000-4000-8000-000000000001'::uuid, 'mia@quillby.example',   'demo-mia'),
    ('e0000000-0000-4000-8000-000000000001'::uuid, 'eve@outsider.example',  'demo-eve')
  ) as t(id, email, pw)
  loop
    delete from auth.users where id = u.id or email = u.email;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
        extensions.crypt(u.pw, extensions.gen_salt('bf')), now(),
        '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), u.id, u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
  end loop;
end $$;
