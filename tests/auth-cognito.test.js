import test, { mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { UserManager } from 'oidc-client-ts';
process.env.AUTH_MODE = 'cognito';
const storage = new Map();
globalThis.window = {
  sessionStorage: {
    getItem: (key) => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
    get length() { return storage.size; },
    key: (index) => [...storage.keys()][index],
  },
  location: { search: '', pathname: '/', assign() {} },
  history: { replaceState() {} },
};
globalThis.document = { title: 'Fragments UI' };
const auth = await import('../src/auth.js');
afterEach(() => { mock.restoreAll(); window.location.search = ''; });
const signedIn = { profile: { email: 'user@example.test', 'cognito:username': 'test-user' }, id_token: 'synthetic-id-token', access_token: 'synthetic-access-token', expired: false };

test('login uses the existing OIDC authorization-code redirect', async () => {
  const redirect = mock.method(UserManager.prototype, 'signinRedirect', async () => {});
  await auth.signIn();
  assert.equal(redirect.mock.callCount(), 1);
});

test('stored Cognito sessions send ID tokens to the backend without logging tokens', async () => {
  mock.method(UserManager.prototype, 'getUser', async () => signedIn);
  const log = mock.method(console, 'log', () => {});
  const user = await auth.getUser();
  assert.equal(user.username, 'test-user');
  assert.equal(user.authorizationHeaders().Authorization, 'Bearer synthetic-id-token');
  assert.equal(log.mock.callCount(), 0);
});

test('callback processing removes authorization codes from the browser URL', async () => {
  window.location.search = '?code=synthetic-code&state=synthetic-state';
  const callback = mock.method(UserManager.prototype, 'signinRedirectCallback', async () => signedIn);
  const replace = mock.method(window.history, 'replaceState');
  assert.equal((await auth.getUser()).email, 'user@example.test');
  assert.equal(callback.mock.callCount(), 1);
  assert.deepEqual(replace.mock.calls[0].arguments, [{}, 'Fragments UI', '/']);
});

test('failed callbacks also clear authorization codes and report failure', async () => {
  window.location.search = '?code=synthetic-code&state=synthetic-state';
  mock.method(UserManager.prototype, 'signinRedirectCallback', async () => { throw new Error('Callback failed'); });
  const replace = mock.method(window.history, 'replaceState');
  await assert.rejects(auth.getUser(), /Callback failed/);
  assert.equal(replace.mock.callCount(), 1);
});

test('missing and expired sessions do not authenticate', async () => {
  const stored = mock.method(UserManager.prototype, 'getUser', async () => null);
  const remove = mock.method(UserManager.prototype, 'removeUser', async () => {});
  assert.equal(await auth.getUser(), null);
  stored.mock.mockImplementation(async () => ({ ...signedIn, expired: true }));
  assert.equal(await auth.getUser(), null);
  assert.equal(remove.mock.callCount(), 1);
});

test('logout clears the local user before navigating to Cognito hosted logout', async () => {
  const order = [];
  mock.method(UserManager.prototype, 'removeUser', async () => { order.push('remove'); });
  const navigate = mock.method(window.location, 'assign', (url) => { order.push('navigate');
    const target = new URL(url);
    assert.equal(target.pathname, '/logout');
    assert.equal(target.searchParams.get('client_id'), '4jg9s8hglddd4dt0rdlj9ur2jf');
    assert.equal(target.searchParams.get('logout_uri'), 'http://localhost:1234');
  });
  await auth.signOut();
  assert.deepEqual(order, ['remove', 'navigate']);
  assert.equal(navigate.mock.callCount(), 1);
});
