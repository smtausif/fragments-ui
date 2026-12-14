import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

process.env.API_URL = 'http://localhost:8080';
const api = await import('../src/api.js');
const user = {
  authorizationHeaders: (type = 'application/json') => ({
    Authorization: 'Bearer synthetic-id-token', 'Content-Type': type,
  }),
};
afterEach(() => mock.restoreAll());

function fetchResponse(response, check = () => {}) {
  return mock.method(globalThis, 'fetch', async (url, options) => { check(url, options); return response; });
}

test('lists expanded metadata using the configured local API and authorization helper', async () => {
  const expected = { status: 'ok', fragments: [{ id: 'id', ownerId: 'owner', type: 'text/plain', size: 5 }] };
  fetchResponse(Response.json(expected), (url, options) => {
    assert.equal(url.origin, 'http://localhost:8080');
    assert.equal(url.pathname, '/v1/fragments');
    assert.equal(url.searchParams.get('expand'), '1');
    assert.equal(options.headers.Authorization, 'Bearer synthetic-id-token');
  });
  assert.deepEqual(await api.getUserFragments(user), expected);
});

test('creates raw image files without converting them to text', async () => {
  const content = new File([new Uint8Array([137, 80, 78, 71])], 'image.png', { type: 'image/png' });
  fetchResponse(Response.json({ fragment: { id: 'image', type: 'image/png' } }, { status: 201, headers: { Location: 'http://localhost:8080/v1/fragments/image' } }),
    (url, options) => {
      assert.equal(options.method, 'POST');
      assert.equal(options.body, content);
      assert.equal(options.headers['Content-Type'], 'image/png');
    });
  const result = await api.createFragment(user, content, 'image/png');
  assert.equal(result.data.fragment.id, 'image');
  assert.equal(result.location, 'http://localhost:8080/v1/fragments/image');
});

test('original text retrieval uses wildcard Accept and encodes IDs', async () => {
  fetchResponse(new Response('café', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }), (url, options) => {
    assert.equal(url.pathname, '/v1/fragments/a%2Fb');
    assert.equal(options.headers.Accept, '*/*');
  });
  assert.deepEqual(await api.getFragment(user, 'a/b'), { content: 'café', contentType: 'text/plain; charset=utf-8' });
});

test('requests Markdown to HTML conversion through Accept', async () => {
  fetchResponse(new Response('<p>Hello</p>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } }), (url, options) => {
    assert.equal(options.headers.Accept, 'text/html');
  });
  assert.equal((await api.getFragment(user, 'md', 'text/html')).content, '<p>Hello</p>');
});

test('requests PNG to JPEG and returns a Blob with the original response bytes', async () => {
  const bytes = new Uint8Array([255, 216, 255, 0]);
  fetchResponse(new Response(bytes, { headers: { 'Content-Type': 'image/jpeg' } }), (url, options) => {
    assert.equal(options.headers.Accept, 'image/jpeg');
  });
  const result = await api.getFragment(user, 'png', 'image/jpeg');
  assert(result.content instanceof Blob);
  assert.deepEqual(new Uint8Array(await result.content.arrayBuffer()), bytes);
  assert.equal(result.contentType, 'image/jpeg');
});

test('retrieves JSON as text for safe viewing and editing', async () => {
  fetchResponse(Response.json({ message: 'hello' }));
  assert.equal((await api.getFragment(user, 'json')).content, '{"message":"hello"}');
});

test('metadata and updates preserve the full stored Content-Type', async () => {
  fetchResponse(Response.json({ fragment: { id: 'id' } }), (url) => assert.equal(url.pathname, '/v1/fragments/id/metadata'));
  assert.deepEqual(await api.getFragmentMetadata(user, 'id'), { fragment: { id: 'id' } });
  mock.restoreAll();
  fetchResponse(Response.json({ fragment: { id: 'id', size: 5 } }), (url, options) => {
    assert.equal(options.method, 'PUT');
    assert.equal(options.headers['Content-Type'], 'text/plain; charset=utf-8');
    assert.equal(options.body, 'café');
  });
  assert.equal((await api.updateFragment(user, 'id', 'café', 'text/plain; charset=utf-8')).fragment.size, 5);
});

test('DELETE accepts 204 without parsing a JSON body', async () => {
  const response = new Response(null, { status: 204 });
  response.json = () => { throw new Error('204 must not be parsed'); };
  fetchResponse(response, (url, options) => assert.equal(options.method, 'DELETE'));
  assert.equal(await api.deleteFragment(user, 'id'), undefined);
});

for (const status of [400, 404, 406, 415, 500]) {
  test(`HTTP ${status} preserves a clear backend error`, async () => {
    fetchResponse(Response.json({ error: { message: 'Backend error detail' } }, { status }));
    await assert.rejects(api.getFragment(user, 'id'), (error) => error.status === status && error.message.includes('Backend error detail'));
  });
}

test('401 requests login again and supports Basic Auth testing through the shared helper', async () => {
  fetchResponse(new Response(null, { status: 401 }), (url, options) => assert.equal(options.headers.Authorization, 'Basic synthetic-test-credentials'));
  await assert.rejects(api.getUserFragments({ authorizationHeaders: () => ({ Authorization: 'Basic synthetic-test-credentials' }) }),
    (error) => error.status === 401 && error.message.includes('Log in again'));
});

test('network failures and non-JSON errors are readable and do not echo sensitive fetch errors', async () => {
  mock.method(globalThis, 'fetch', async () => { throw new Error('synthetic-sensitive-error'); });
  await assert.rejects(api.getUserFragments(user), (error) => error.message.includes('Unable to reach the API') && !error.message.includes('synthetic-sensitive'));
  mock.restoreAll();
  fetchResponse(new Response('Proxy unavailable', { status: 502 }));
  await assert.rejects(api.getUserFragments(user), /Request failed \(502\)/);
});
