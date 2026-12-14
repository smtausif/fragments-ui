export const apiUrl = process.env.API_URL || 'http://fragments-alb-397996514.us-east-2.elb.amazonaws.com';
export const isBasicAuth = process.env.AUTH_MODE === 'basic';

const region = process.env.AWS_REGION || 'us-east-2';
const pool = process.env.AWS_COGNITO_POOL_ID || 'us-east-2_z66se9HQM';
const authority = `https://cognito-idp.${region}.amazonaws.com/${pool}`;
const configuredDomain = process.env.AWS_COGNITO_DOMAIN || 'smtausif-fragments-2026.auth.us-east-2.amazoncognito.com';
export const cognitoDomain = new URL(configuredDomain.includes('://') ? configuredDomain : `https://${configuredDomain}`).origin;
export const logoutRedirect = process.env.OAUTH_SIGN_OUT_REDIRECT_URL || 'http://localhost:1234';

export const cognitoAuthConfig = {
  authority,
  client_id: process.env.AWS_COGNITO_CLIENT_ID || '4jg9s8hglddd4dt0rdlj9ur2jf',
  redirect_uri: process.env.OAUTH_SIGN_IN_REDIRECT_URL || 'http://localhost:1234',
  post_logout_redirect_uri: logoutRedirect,
  response_type: 'code',
  scope: 'openid email',
  automaticSilentRenew: false,
  metadata: {
    issuer: authority,
    authorization_endpoint: `${cognitoDomain}/oauth2/authorize`,
    token_endpoint: `${cognitoDomain}/oauth2/token`,
    userinfo_endpoint: `${cognitoDomain}/oauth2/userInfo`,
    revocation_endpoint: `${cognitoDomain}/oauth2/revoke`,
    jwks_uri: `${authority}/.well-known/jwks.json`,
  },
};

export function hostedLogoutUrl() {
  const url = new URL('/logout', cognitoDomain);
  url.searchParams.set('client_id', cognitoAuthConfig.client_id);
  url.searchParams.set('logout_uri', logoutRedirect);
  return url.toString();
}
