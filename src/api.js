// src/api.js

// fragments microservice API to use, defaults to localhost:8080 if not set in env
const apiUrl = process.env.API_URL || 'http://localhost:8080';

export async function getUserFragments(user) {
  console.log('Requesting user fragments data...');

  try {
    const fragmentsUrl = new URL('/v1/fragments', apiUrl);

    const res = await fetch(fragmentsUrl, {
      headers: user.authorizationHeaders(),
    });

    if (!res.ok) {
      throw new Error(`${res.status} ${res.statusText}`);
    }

    const data = await res.json();

    console.log('Successfully got user fragments data', { data });

    return data;
  } catch (err) {
    console.error('Unable to call GET /v1/fragments', { err });
  }
}

export async function createFragment(user, text) {
  console.log('Creating text fragment...');

  const fragmentsUrl = new URL('/v1/fragments', apiUrl);

  const res = await fetch(fragmentsUrl, {
    method: 'POST',
    headers: user.authorizationHeaders('text/plain'),
    body: text,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }

  console.log('Successfully created fragment', {
    location: res.headers.get('Location'),
    data,
  });

  return {
    location: res.headers.get('Location'),
    data,
  };
}