## cURL

These commands call each endpoint with cURL and `jq`. Replace `ABC`, the credentials and the example IDs with your own.

```bash
# 1. Authenticate
TOKEN=$(curl -s -X POST https://prod-wl.fitmatch.io/reflect-auth/client-credentials \
  -H "Content-Type: application/json" \
  -d '{
    "client_id": "YOUR_CLIENT_ID",
    "client_secret": "YOUR_CLIENT_SECRET",
    "grant_type": "client_credentials"
  }' | jq -r '.access_token')

# 2. List athletes
curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/athletes?limit=25" \
  -H "Authorization: Bearer $TOKEN"

# 3. Get a single athlete
curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/athletes/a1b2c3d4-e5f6-7890-abcd-ef1234567890" \
  -H "Authorization: Bearer $TOKEN"

# 4. List completed scans
curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/scans?status=completed&limit=50" \
  -H "Authorization: Bearer $TOKEN"

# 5. Get a single scan (includes operatorName and customId)
curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/scans/5bb5e4d3-005d-4f30-8ce2-616a4b2d1825" \
  -H "Authorization: Bearer $TOKEN"

# 6. Download a 3D model file
URL=$(curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/scans/5bb5e4d3-005d-4f30-8ce2-616a4b2d1825/model/url?extension=pcd" \
  -H "Authorization: Bearer $TOKEN" | jq -r '.download_url')
curl -o model.pcd "$URL"

# 7. Export scan data
curl -s -X POST "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/export" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"data_type":"scans","format":"json","filters":{"date_range":{"start":"2026-01-01","end":"2026-04-01"}}}'
```
