import test from 'node:test';
import assert from 'node:assert/strict';

for (const name of ['API_URL', 'AUTH_MODE', 'AWS_REGION', 'AWS_COGNITO_POOL_ID', 'AWS_COGNITO_CLIENT_ID',
  'AWS_COGNITO_DOMAIN', 'OAUTH_SIGN_IN_REDIRECT_URL', 'OAUTH_SIGN_OUT_REDIRECT_URL']) delete process.env[name];
const config = await import('../src/config.js');

test('defaults to the supplied production API and Cognito configuration', () => {
  assert.equal(config.apiUrl, 'http://fragments-alb-397996514.us-east-2.elb.amazonaws.com');
  assert.equal(config.isBasicAuth, false);
  assert.equal(config.cognitoAuthConfig.authority, 'https://cognito-idp.us-east-2.amazonaws.com/us-east-2_z66se9HQM');
  assert.equal(config.cognitoAuthConfig.client_id, '4jg9s8hglddd4dt0rdlj9ur2jf');
  assert.equal(config.cognitoAuthConfig.redirect_uri, 'http://localhost:1234');
  assert.equal(config.cognitoAuthConfig.response_type, 'code');
  assert.equal(config.cognitoAuthConfig.metadata.authorization_endpoint, 'https://smtausif-fragments-2026.auth.us-east-2.amazoncognito.com/oauth2/authorize');
});

test('Cognito logout targets the hosted domain with the allowed logout URI and client ID', () => {
  const url = new URL(config.hostedLogoutUrl());
  assert.equal(url.origin, 'https://smtausif-fragments-2026.auth.us-east-2.amazoncognito.com');
  assert.equal(url.pathname, '/logout');
  assert.equal(url.searchParams.get('client_id'), '4jg9s8hglddd4dt0rdlj9ur2jf');
  assert.equal(url.searchParams.get('logout_uri'), 'http://localhost:1234');
  assert.equal(url.searchParams.has('id_token_hint'), false);
});

test('environment settings keep local API and test authentication configurable', async () => {
  process.env.API_URL = 'http://localhost:8080';
  process.env.AUTH_MODE = 'basic';
  process.env.AWS_COGNITO_DOMAIN = 'https://example.auth.us-east-2.amazoncognito.com';
  process.env.OAUTH_SIGN_OUT_REDIRECT_URL = 'http://localhost:1234/signed-out';
  const local = await import('../src/config.js?local');
  assert.equal(local.apiUrl, 'http://localhost:8080');
  assert.equal(local.isBasicAuth, true);
  assert.equal(new URL(local.hostedLogoutUrl()).searchParams.get('logout_uri'), 'http://localhost:1234/signed-out');
});
