## JavaScript / Node.js

A minimal client using the built-in `fetch` (Node.js 18 or later). Run it as an ES module, since the usage section uses top-level `await`.

```javascript
class ReflectAPI {
  constructor(clientId, clientSecret) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.baseUrl = 'https://prod-wl.fitmatch.io/reflect';
    this.token = null;
    this.tokenExpiresAt = 0;
  }

  async authenticate() {
    const res = await fetch(`${this.baseUrl}-auth/client-credentials`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: 'client_credentials',
      }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(`Auth failed: ${res.status} ${body.message || ''}`.trim());
    }

    const data = await res.json();
    this.token = data.access_token;
    // Refresh 30 seconds early so a token never expires mid-request
    this.tokenExpiresAt = Date.now() + (data.expires_in - 30) * 1000;
  }

  async request(path, options = {}) {
    if (!this.token || Date.now() >= this.tokenExpiresAt) {
      await this.authenticate();
    }
    const res = await fetch(`${this.baseUrl}/client/v1${path}`, {
      ...options,
      headers: { Authorization: `Bearer ${this.token}`, ...options.headers },
    });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (!res.ok) {
      // Data endpoints return {"error": {"code", "message"}}; rate-limit responses are not JSON
      const body = isJson ? await res.json() : null;
      const err = new Error(body?.error?.message || `HTTP ${res.status}`);
      err.status = res.status;
      err.code = body?.error?.code || (res.status === 403 ? 'RATE_LIMITED' : null);
      throw err;
    }
    return isJson ? res.json() : res.text();
  }

  // Athletes
  listAthletes(orgId, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/orgs/${orgId}/athletes${qs ? `?${qs}` : ''}`);
  }

  // Fetch every athlete, one page at a time
  async listAllAthletes(orgId, params = {}) {
    const all = [];
    let offset = 0;
    while (true) {
      const { athletes, pagination } = await this.listAthletes(orgId, { ...params, limit: 100, offset });
      all.push(...athletes);
      if (!pagination.has_more) return all;
      offset += pagination.limit;
    }
  }

  getAthlete(orgId, athleteId) {
    return this.request(`/orgs/${orgId}/athletes/${athleteId}`);
  }

  // Scans
  listScans(orgId, params = {}) {
    const qs = new URLSearchParams(params).toString();
    return this.request(`/orgs/${orgId}/scans${qs ? `?${qs}` : ''}`);
  }

  getScan(orgId, scanId) {
    return this.request(`/orgs/${orgId}/scans/${scanId}`);
  }

  // Measurements
  getMeasurements(orgId, scanId, types) {
    const qs = types ? `?types=${types}` : '';
    return this.request(`/orgs/${orgId}/scans/${scanId}/measurements${qs}`);
  }

  // 3D model download URL
  getModelUrl(orgId, scanId, extension = 'pcd') {
    return this.request(`/orgs/${orgId}/scans/${scanId}/model/url?extension=${extension}`);
  }

  // Export
  exportData(orgId, body) {
    return this.request(`/orgs/${orgId}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
}

// --- Usage ---

const api = new ReflectAPI('YOUR_CLIENT_ID', 'YOUR_CLIENT_SECRET');

// List athletes sorted by last name
const { athletes, pagination } = await api.listAthletes('ABC', {
  limit: 100,
  sort: 'last_name',
  order: 'asc',
});

// Get a single scan — response includes operatorName and customId
const { scan } = await api.getScan('ABC', '5bb5e4d3-005d-4f30-8ce2-616a4b2d1825');
console.log(scan.operatorName); // "Jane Trainer"
console.log(scan.customId);     // "PT-00451"

// Download a 3D model
const { download_url } = await api.getModelUrl('ABC', scan.scanId, 'pcd');

// Every athlete in the organization, excluding test profiles
const everyone = (await api.listAllAthletes('ABC')).filter(a => !a.isTestAthlete);

// Export all completed scans for Q1 2026 (end is the day after the period)
const rows = await api.exportData('ABC', {
  data_type: 'scans',
  format: 'json',
  filters: {
    date_range: { start: '2026-01-01', end: '2026-04-01' },
    status: 'completed',
  },
});

// Handle errors by code
try {
  await api.getScan('ABC', '00000000-0000-0000-0000-000000000000');
} catch (err) {
  if (err.code === 'SCAN_NOT_FOUND') console.log('No such scan');
  else throw err;
}
```
