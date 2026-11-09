
// src/api.js

const apiUrl = process.env.API_URL || 'http://localhost:8080';

// Get all fragments with expanded metadata.
export async function getUserFragments(user) {
  const url = new URL('/v1/fragments?expand=1', apiUrl);

  const res = await fetch(url, {
    headers: user.authorizationHeaders(),
  });

  if (!res.ok) {
    throw new Error(`Unable to get fragments: ${res.status}`);
  }

  const data = await res.json();

  console.log('Retrieved fragments:', data);

  return data;
}

// Create text, Markdown, or JSON fragments.
export async function createFragment(user, content, type = 'text/plain') {
  const url = new URL('/v1/fragments', apiUrl);

  const res = await fetch(url, {
    method: 'POST',
    headers: user.authorizationHeaders(type),
    body: content,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(`Unable to create fragment: ${res.status}`);
  }

  const location = res.headers.get('Location');

  console.log('Fragment created:', { location, data });

  return {
    location,
    data,
  };
}

// Retrieve original fragment content or converted HTML.
export async function getFragment(user, id, accept = '*/*') {
  const url = new URL(`/v1/fragments/${encodeURIComponent(id)}`, apiUrl);

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${user.idToken}`,
      Accept: accept,
    },
  });

  if (!res.ok) {
    throw new Error(`Unable to retrieve fragment: ${res.status}`);
  }

  return {
    content: await res.text(),
    contentType: res.headers.get('Content-Type'),
  };
}

// Get metadata for one fragment.
export async function getFragmentMetadata(user, id) {
  const url = new URL(
    `/v1/fragments/${encodeURIComponent(id)}/metadata`,
    apiUrl
  );

  const res = await fetch(url, {
    headers: user.authorizationHeaders(),
  });

  if (!res.ok) {
    throw new Error(`Unable to retrieve metadata: ${res.status}`);
  }

  return res.json();
}
