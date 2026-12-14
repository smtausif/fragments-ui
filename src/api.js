import { apiUrl } from './config.js';
import { isImage } from './fragments.js';

async function request(user, path, options = {}) {
  let response;
  try {
    response = await fetch(new URL(path, apiUrl), {
      ...options,
      headers: { ...user.authorizationHeaders(), ...options.headers },
    });
  } catch {
    throw new Error('Unable to reach the API. Check the API URL and connection.');
  }
  if (!response.ok) {
    let detail;
    try { detail = (await response.json()).error?.message; } catch { /* Use the HTTP status. */ }
    const error = new Error(
      response.status === 401
        ? 'Your session is missing or expired. Log in again.'
        : `Request failed (${response.status})${detail ? `: ${detail}` : '.'}`
    );
    error.status = response.status;
    throw error;
  }
  return response;
}

const fragmentPath = (id) => `/v1/fragments/${encodeURIComponent(id)}`;

export async function getUserFragments(user) {
  return (await request(user, '/v1/fragments?expand=1')).json();
}

export async function createFragment(user, content, type = 'text/plain') {
  const response = await request(user, '/v1/fragments', {
    method: 'POST', headers: user.authorizationHeaders(type), body: content,
  });
  return { location: response.headers.get('Location'), data: await response.json() };
}

export async function getFragment(user, id, accept = '*/*') {
  const response = await request(user, fragmentPath(id), { headers: { Accept: accept } });
  const contentType = response.headers.get('Content-Type') || 'application/octet-stream';
  return {
    content: isImage(contentType) ? await response.blob() : await response.text(),
    contentType,
  };
}

export async function getFragmentMetadata(user, id) {
  return (await request(user, `${fragmentPath(id)}/metadata`)).json();
}

export async function updateFragment(user, id, content, type) {
  return (await request(user, fragmentPath(id), {
    method: 'PUT', headers: user.authorizationHeaders(type), body: content,
  })).json();
}

export async function deleteFragment(user, id) {
  await request(user, fragmentPath(id), { method: 'DELETE' });
  // The backend returns 204 with no response body.
}
