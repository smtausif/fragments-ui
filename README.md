# Fragments UI — Assignment 3

A simple browser client for the existing Fragments API using Cognito hosted login
and the existing `oidc-client-ts` authorization-code/PKCE flow. The backend receives
the Cognito **ID token** through the shared `authorizationHeaders()` helper.
Login errors and expired sessions prompt the user to log in again. Logout clears
the local session and redirects to Cognito's `/logout` endpoint.

## Run locally against the deployed API

Use Node.js 22 or later. Install dependencies with `npm ci` if needed.

The existing private `.env` was preserved. It currently selects local Basic Auth
and contains older Cognito IDs. Back it up or edit it manually before production
verification; use the public values in `.env.example`:

```dotenv
API_URL=http://fragments-alb-397996514.us-east-2.elb.amazonaws.com
AUTH_MODE=cognito
AWS_REGION=us-east-2
AWS_COGNITO_POOL_ID=us-east-2_z66se9HQM
AWS_COGNITO_CLIENT_ID=4jg9s8hglddd4dt0rdlj9ur2jf
AWS_COGNITO_DOMAIN=smtausif-fragments-2026.auth.us-east-2.amazoncognito.com
OAUTH_SIGN_IN_REDIRECT_URL=http://localhost:1234
OAUTH_SIGN_OUT_REDIRECT_URL=http://localhost:1234
```

```sh
npm start -- --port 1234
```

Open **http://localhost:1234**. Restart Parcel after changing environment settings.
The app client must allow the exact callback and sign-out URL above, authorization
code flow with PKCE, and `openid email` scopes. Use a public Cognito app client
without a client secret. These AWS client settings require manual verification;
this task does not change AWS resources.

Configuration defaults to the supplied production values when no overrides exist.
Parcel embeds environment settings at build time; Nginx/runtime variables do not
replace values in an already built bundle. Keep `.env` ignored and do not put AWS
access keys, client secrets or real user passwords into browser configuration.

## Local API testing

The previous Basic Auth testing support is retained. Against the backend Compose
stack, use these overrides in the private `.env` and restart Parcel:

```dotenv
API_URL=http://localhost:8080
AUTH_MODE=basic
BASIC_AUTH_USERNAME=test-user1@fragments-testing.com
BASIC_AUTH_PASSWORD=test-password1
```

Use only the backend's synthetic test accounts in this mode. Logging out stays
logged out in that tab until the local test login button is clicked again.

## Functionality

- The fragment table lists ID, full Content-Type, byte size, created/updated dates
  and owner ID. Select a row to see complete metadata and original content.
- Create plain text, Markdown, HTML, CSV, JSON or YAML using the text editor.
  Create PNG, JPEG, WebP, AVIF or GIF fragments using the matching image file input.
- View text/JSON as safe text; HTML also has a sandboxed preview with scripts and
  network access disabled. Images are fetched with authentication and shown using
  Blob URLs, which are revoked when replaced, deleted or left behind.
- Update the original text or upload a replacement image of the same type. PUT
  preserves the original full Content-Type. Viewing a conversion does not replace
  the editor's original data. Delete handles the backend's empty 204 response.
- The conversion selector follows the backend matrix exactly: Markdown → HTML/plain;
  HTML → plain; CSV → plain/JSON; JSON → YAML/plain; YAML → plain; plain → plain;
  and every image format → all five image formats. Original formats are also available.
  Conversions use Accept headers. Markdown also retains its HTML shortcut button.
- Operations show progress, success or error messages; controls are disabled while
  requests run. Invalid JSON and mismatched/missing image files are reported before
  submitting. Backend errors, including 400/401/404/406/415/500, remain visible.

## Validation and manual browser checks

```sh
npm test
npm run build
```

The Node test suite covers the API client, binary responses and 204 deletion,
conversion matrix, content validation, Cognito callbacks/logout/expired sessions,
production configuration and existing Basic Auth support. It uses mocked network
responses and does not contact AWS.

Manually verify the following against the real Cognito client and API:

1. Switch the private `.env` to the supplied Cognito configuration, restart Parcel,
   log in through the hosted page, and confirm return to localhost:1234. Log out,
   confirm the hosted session ends, and log in again.
2. Create and select each of the eleven types. Small valid image fixtures are
   available in `../fragments/tests/integration/fixtures/`. Check complete metadata,
   UTF-8 byte sizes and rendered image previews.
3. View Markdown as HTML and PNG as JPEG. Exercise the other allowed conversions;
   confirm the original type, stored content, size and timestamps stay unchanged.
4. Edit a text fragment and replace an image with the same format. Confirm content,
   size and updated timestamps refresh. Delete a selected fragment and refresh.
5. Try invalid JSON, a mismatched image upload and an expired login. Confirm readable
   errors. Log in as a second user and confirm fragments remain isolated.

No frontend or backend deployment is performed by these commands.
