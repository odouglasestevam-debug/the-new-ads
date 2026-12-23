// Banco isolado (PGlite) com os stubs do Supabase (auth, vault) e a migração do Conta Certa.
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';

const ler = (p) => readFile(new URL(p, import.meta.url), 'utf8');
export const DOUGLAS = '00000000-0000-0000-0000-00000000000d';
export const FABIOLI = '00000000-0000-0000-0000-00000000000f';
export const ESTRANHO = '00000000-0000-0000-0000-0000000000ee';

export async function novoBanco() {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema vault;
    create table auth.users(id uuid primary key, email text);
    create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid, status text);
    create table vault.decrypted_secrets(name text, decrypted_secret text);
    create function vault.create_secret(s text, n text, d text default null) returns uuid language sql as $$
      insert into vault.decrypted_secrets values (n, s); select gen_random_uuid() $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
    grant usage on schema auth, vault to authenticated, service_role;
    insert into auth.users values ('${DOUGLAS}', 'OdouglasEstevam@gmail.com'), ('${FABIOLI}', 'fabidsf4@gmail.com'), ('${ESTRANHO}', 'outra@exemplo.com');
  `);
  await db.exec(await ler('../supabase/migrations/0001_estrutura.sql'));
  return db;
}

// Troca o "hoje" como superusuário e volta ao papel em que o teste estava.
export async function hoje(db, d) {
  const papel = (await db.query('select current_user u')).rows[0].u;
  await db.exec(`reset role; create or replace function contacerta.hoje() returns date language sql stable as $$ select '${d}'::date $$; set role ${papel};`);
}
export async function como(db, papel, sub) {
  await db.exec('reset role');
  const claims = papel === 'service_role' ? { role: 'service_role' } : papel === 'anon' ? { role: 'anon' } : { sub, role: 'authenticated', aal: 'aal1' };
  await db.exec(`select set_config('request.jwt.claims', '${JSON.stringify(claims)}', false); set role ${papel};`);
}

