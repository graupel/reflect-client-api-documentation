## Quickstart

The Reflect Client Data API lets your organization pull athlete profiles, scan results, measurements and 3D model files into your own systems, such as analytics platforms, dashboards and custom applications.

You need your `client_id` and `client_secret`, and your organization ID, `org_id`, which is provided together with your credentials. The `org_id` is case-sensitive. The examples use `ABC`.

1. **Get your credentials.** A `client_id` and `client_secret` are provisioned when you purchase a Reflect license.
2. **Authenticate.** Exchange your credentials for a short-lived access token (OAuth 2.0 client credentials).
3. **Call the API.** Send the token with every request to read athlete profiles, scan results, measurements and 3D model files.

The steps below use cURL and `jq`. Run them from a server, never from a browser or mobile app.

**Step 1: get a token** with [Obtain an Access Token](#tag/Auth/operation/obtainAccessToken).

```bash
# 1. Authenticate
TOKEN=$(curl -s -X POST https://prod-wl.fitmatch.io/reflect-auth/client-credentials \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "YOUR_CLIENT_ID",
    "client_secret": "YOUR_CLIENT_SECRET",
    "grant_type": "client_credentials"
  }' | jq -r '.access_token')
```

The response is a JSON object with `access_token`, `token_type` (`Bearer`) and `expires_in` (`3600`: the token is valid for 1 hour). Reuse the token until it expires, as described in [Auth and token caching](#section/Guides/Auth-and-token-caching).

**Step 2: find a completed scan** with [List Scans](#tag/Scans/operation/listScans).

```bash
BASE=https://prod-wl.fitmatch.io/reflect/client/v1
ORG_ID=ABC

# 2. The most recent completed scan
SCAN_ID=$(curl -s "$BASE/orgs/$ORG_ID/scans?status=completed&limit=1" \
  -H "Authorization: Bearer $TOKEN" | jq -r '.scans[0].scanId')
```

**Step 3: read its measurements** with [Get Measurements](#tag/Scans/operation/getMeasurements).

```bash
# 3. Height and physique groups only
curl -s "$BASE/orgs/$ORG_ID/scans/$SCAN_ID/measurements?types=height,physique_metrics" \
  -H "Authorization: Bearer $TOKEN" | jq '.measurements.height.body_height'
```

`body_height` is in meters: multiply by `100` for centimeters. Responses carry no units; the table under [Measurements and units](#section/API-overview/Measurements-and-units) lists them. Treat every group and key as optional, and expect `null` values.

Use `measurements` only when the scan's `scanStatus` is `completed`, which is why step 2 asks for `status=completed`.

**Next steps**

- [Auth and token caching](#section/Guides/Auth-and-token-caching): reuse tokens and handle `401` responses.
- [Pagination](#section/Guides/Pagination): fetch every athlete or scan.
- [Scan statuses and polling](#section/Guides/Scan-statuses-and-polling): pick up new results as scans complete.
- [Errors and retries](#section/Guides/Errors-and-retries): what to retry, and when.
- [Re-syncing after scans are reprocessed](#section/Guides/Re-syncing-after-scans-are-reprocessed): replace values that changed.
- [Code examples](#section/Code-examples): cURL, JavaScript and Python clients.
