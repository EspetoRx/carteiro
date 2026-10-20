# Authentication test guide

The request exports in this project use the `.creq` (Carteiro Request) extension. The file content is JSON, but request opening is intentionally restricted to `.creq` files.

Use these public endpoints with non-production credentials. Never paste a real secret into a shared issue, screenshot, or repository.

## Basic Auth

- Method: `GET`
- URL: `https://httpbin.org/basic-auth/test-user/test-password`
- Auth: `Basic Auth`
- Username: `test-user`
- Password: `test-password`
- Expected response: HTTP `200` and JSON containing `authenticated: true`.

## Bearer and JWT Bearer

- Method: `GET`
- URL: `https://httpbin.org/anything`
- Auth: `Bearer Token` or `JWT Bearer`
- Token: `demo-token`
- Expected response: HTTP `200`; inspect `headers.Authorization` in the echoed JSON.
- This endpoint checks header transport, not JWT cryptographic validity. For JWT validation, use an API you own and a token issued by its identity provider.

## Digest Auth

- Method: `GET`
- URL: `https://httpbin.org/digest-auth/auth/test-user/test-password`
- Auth: `Digest Auth`
- Username: `test-user`
- Password: `test-password`
- Expected response: HTTP `200` after Digest challenge negotiation.
- Carteiro sends the first request, reads the server's `WWW-Authenticate` challenge, calculates the MD5 response, and retries automatically. A prebuilt `Authorization` header is not sufficient.

## API Key

- Method: `GET`
- URL: `https://httpbin.org/anything`
- Auth: `API Key`
- Key: `X-Demo-Key`
- Value: `demo-value`
- Add to: `Header`
- Expected response: HTTP `200`; inspect the echoed `X-Demo-Key` header.

## OAuth 2.0

- Method: `GET`
- URL: `https://httpbin.org/anything`
- Auth: `OAuth 2.0`
- Token: `demo-oauth-token`
- Expected response: HTTP `200`; inspect `headers.Authorization`.
- This verifies Bearer transport only. OAuth 2.0 token issuance requires an authorization server and client registration.

## OAuth 1.0, Hawk, AWS Signature, and Akamai EdgeGrid

These schemes sign the request using a credential pair and request-specific data. `httpbin.org` can echo a request, but it cannot validate those signatures. The current request client exposes configuration fields for these schemes; use the provider sandbox to validate the signature end to end.

To test them end to end, use a sandbox belonging to the provider:

- OAuth 1.0: create a test application in the target provider and copy its consumer key/secret and token/secret.
- Hawk: create an account in the service exposing Hawk and copy the Hawk ID/key.
- AWS Signature: use an AWS IAM user restricted to a sandbox API Gateway or S3 resource, with a short-lived access key and the correct region/service.
- Akamai EdgeGrid: use an Akamai API client credential with the target hostname and access token.

Use `https://httpbin.org/anything` only to inspect the generated headers while developing; do not consider HTTP `200` proof that a signature is valid.

## NTLM [Beta]

NTLM is negotiated with a server challenge and normally depends on the operating system credential provider. `httpbin.org` does not provide an NTLM test endpoint. Reproduce this with an internal test server or a controlled Windows/IIS sandbox.

## Safe test procedure

1. Use the exact URLs above and temporary/demo values.
2. Send the request and inspect the Response body for echoed headers.
3. For Digest/NTLM, verify that the client handles the `401` challenge and retry.
4. Revoke or delete provider credentials after testing.
5. Never commit authentication values to workspace exports or source control.
