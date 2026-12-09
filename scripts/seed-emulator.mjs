// Creates the test admin in the running emulators: admin@typex.test / typex-admin, and admins/<uid> = true.
// Usage: npm run emulators (in one terminal), then npm run seed (in another).
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const DB = 'http://127.0.0.1:9000';
// The default instance: the only one the emulator protects with database.rules.json.
const NS = 'demo-typex-default-rtdb';
const EMAIL = 'admin@typex.test';
const PASSWORD = 'typex-admin';

async function call(path) {
  const res = await fetch(`${AUTH}/${path}?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, returnSecureToken: true }),
  });
  return { ok: res.ok, json: await res.json() };
}

async function main() {
  let r = await call('accounts:signUp');
  if (!r.ok && r.json?.error?.message === 'EMAIL_EXISTS') r = await call('accounts:signInWithPassword');
  if (!r.ok) throw new Error(`auth emulator: ${JSON.stringify(r.json)}`);
  const uid = r.json.localId;

  const res = await fetch(`${DB}/admins/${uid}.json?ns=${NS}`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: 'true',
  });
  if (!res.ok) throw new Error(`database emulator: ${res.status} ${await res.text()}`);
  console.log(`Admin ready: ${EMAIL} / ${PASSWORD} (uid ${uid})`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  console.error('Are the emulators running? Start them with: npm run emulators');
  process.exit(1);
});
