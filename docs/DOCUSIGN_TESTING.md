DocuSign Live-Mode Testing
==========================

This document explains how to perform a live-mode DocuSign test of the envelope creation flow and how to receive webhooks (DocuSign Connect) locally.

Prerequisites
- A DocuSign developer (demo) account with an integration key and an OAuth access token (JWT or OAuth flow).
- `DOCUSIGN_INTEGRATOR_KEY`, `DOCUSIGN_ACCESS_TOKEN`, and `DOCUSIGN_ACCOUNT_ID` set in your `.env`.
- A publicly reachable webhook endpoint (use `ngrok` or similar when testing locally).

Create an envelope and get a signing URL
---------------------------------------

1. Populate `.env` (or set env vars):

   - `DOCUSIGN_INTEGRATOR_KEY`
   - `DOCUSIGN_ACCESS_TOKEN`
   - `DOCUSIGN_ACCOUNT_ID`
   - optional: `DOCUSIGN_BASE_URL` (defaults to DocuSign demo base)

2. Provide a publicly-accessible document URL (must be reachable by the DocuSign servers) or host the file on a public location.

3. Run the test harness:

```bash
npm run docusign:test
```

The script will prompt for the document URL, recipient name and email, and the return URL (where the recipient will be redirected after signing).

Receiving webhooks locally
--------------------------

DocuSign Connect sends webhook notifications to a public endpoint. To test locally you can use `ngrok`:

```bash
ngrok http 3000
```

Copy the HTTPS `ngrok` URL (e.g. `https://abcd1234.ngrok.io`) and configure DocuSign Connect in your DocuSign developer account to post to `https://abcd1234.ngrok.io/api/integrations/esign/docusign/webhook`.

Verification
- The script prints the returned signing URL. Open it to complete the signature.
- The webhook processor is implemented at `app/api/integrations/esign/docusign/webhook/route.ts` and will parse incoming Connect notifications.

Security notes
- Do not commit real production DocuSign credentials to the repository. Use environment variables and secrets in CI.
- For production, validate DocuSign Connect HMAC signatures using `DOCUSIGN_WEBHOOK_SECRET` and verify the payload.
