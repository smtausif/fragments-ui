import test, { mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.AUTH_MODE = 'basic';
process.env.BASIC_AUTH_USERNAME = 'test-user@example.test';
process.env.BASIC_AUTH_PASSWORD = 'synthetic-test-password';
const storage = new Map();
globalThis.sessionStorage = {
  getItem: (key) => storage.get(key) || null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};
globalThis.window = { location: { reload() {} } };
const auth = await import('../src/auth.js');
afterEach(() => { mock.restoreAll(); storage.clear(); });

test('preserves the existing local Basic Auth architecture', async () => {
  assert.equal(auth.isBasicAuth, true);
  const user = await auth.getUser();
  assert.equal(user.username, 'test-user@example.test');
  assert.equal(user.authorizationHeaders('image/png')['Content-Type'], 'image/png');
  assert.equal(user.authorizationHeaders().Authorization, `Basic ${btoa('test-user@example.test:synthetic-test-password')}`);
});

test('local logout stays logged out until the user explicitly logs in again', async () => {
  const reload = mock.method(window.location, 'reload');
  await auth.signOut();
  assert.equal(await auth.getUser(), null);
  await auth.signIn();
  assert((await auth.getUser()).authorizationHeaders);
  assert.equal(reload.mock.callCount(), 2);
});

test('missing local test credentials give a clear error', async () => {
  const password = process.env.BASIC_AUTH_PASSWORD;
  delete process.env.BASIC_AUTH_PASSWORD;
  try { await assert.rejects(auth.getUser(), /test username and password/); }
  finally { process.env.BASIC_AUTH_PASSWORD = password; }
});
