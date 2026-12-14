import { UserManager } from 'oidc-client-ts';
import { isBasicAuth, cognitoAuthConfig, hostedLogoutUrl } from './config.js';

export { isBasicAuth } from './config.js';
const userManager = isBasicAuth ? null : new UserManager(cognitoAuthConfig);
const basicSignedOutKey = 'fragments-basic-signed-out';

export async function signIn() {
  if (isBasicAuth) {
    sessionStorage.removeItem(basicSignedOutKey);
    window.location.reload();
    return;
  }
  await userManager.signinRedirect();
}

export async function signOut() {
  if (isBasicAuth) {
    sessionStorage.setItem(basicSignedOutKey, 'true');
    window.location.reload();
    return;
  }
  await userManager.removeUser();
  window.location.assign(hostedLogoutUrl());
}

function formatUser(user) {
  return {
    username: user.profile['cognito:username'] || user.profile.email || 'User',
    email: user.profile.email,
    // The backend verifies ID tokens, not access tokens.
    authorizationHeaders: (type = 'application/json') => ({
      'Content-Type': type,
      Authorization: `Bearer ${user.id_token}`,
    }),
  };
}

export async function getUser() {
  if (isBasicAuth) {
    if (sessionStorage.getItem(basicSignedOutKey)) return null;
    const email = process.env.BASIC_AUTH_USERNAME;
    const password = process.env.BASIC_AUTH_PASSWORD;
    if (!email || !password) throw new Error('Basic Authentication requires a test username and password.');
    return {
      username: email,
      email,
      authorizationHeaders: (type = 'application/json') => ({
        'Content-Type': type,
        Authorization: `Basic ${btoa(`${email}:${password}`)}`,
      }),
    };
  }

  const params = new URLSearchParams(window.location.search);
  let user;
  if (params.has('code') || (params.has('error') && params.has('state'))) {
    try {
      user = await userManager.signinRedirectCallback();
    } finally {
      // Remove authorization codes/state even if callback processing fails.
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  } else {
    user = await userManager.getUser();
  }
  if (!user || user.expired || !user.id_token) {
    if (user) await userManager.removeUser();
    return null;
  }
  return formatUser(user);
}
