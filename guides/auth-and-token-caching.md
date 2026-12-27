## Auth and token caching

Get tokens from [Obtain an Access Token](#tag/Auth/operation/obtainAccessToken) and send them on every data request as `Authorization: Bearer <access_token>`, exactly in that form. Treat `access_token` as an opaque string, and send only tokens issued by Obtain an Access Token.

**Cache the token.** Keep one token per set of credentials and reuse it for `expires_in` seconds (`3600`), counted from when you received it. Request a new one shortly before it expires, for example 60 seconds early, so a token never expires mid-request. Token requests count toward the [rate limit](#section/API-overview/Rate-limits) together with data requests, so don't request a token per call.

**Share one token request.** When several requests need a token at the same time, let them wait on a single in-flight token request instead of each starting its own.

**Handle `401` on the data endpoints by its `error.code`:**

- `MISSING_AUTH`: the `Authorization` header is missing or doesn't start with `Bearer `. Fix the header; a retry won't help.
- `INVALID_TOKEN`: discard the cached token, request a new one and retry the call once. If the new token is also rejected, back off and retry later, and contact support if it continues.

**Token endpoint errors** have a JSON body of the form `{"message": "..."}`. Act on the status code, not the message text, which can change:

| Status | What to do |
|---|---|
| `400` | The request body is invalid. Fix the request. |
| `401` | The `client_id` or `client_secret` isn't valid. Check your credentials; don't retry in a loop. |
| `403` with a JSON body | Your API client is deactivated. Contact your FitMatch representative. |
| `403` whose body isn't JSON | Rate-limit rejection. Back off and retry. |
| `5xx` | Server error. Retry later with backoff. |

**Keep credentials on your servers.** Store your `client_id` and `client_secret` in environment variables or a secrets manager. Never put them, or tokens, in client-side code, source control or logs.

This sketch caches the token, shares one token request between concurrent callers and retries once on `401 INVALID_TOKEN`:

```javascript
const TOKEN_URL = 'https://prod-wl.fitmatch.io/reflect-auth/client-credentials';
const BASE_URL = 'https://prod-wl.fitmatch.io/reflect/client/v1';

class TokenCache {
  constructor(clientId, clientSecret) {
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.token = null;
    this.tokenExpiresAt = 0;
    this.pending = null; // the one in-flight token request
  }

  get() {
    if (this.token && Date.now() < this.tokenExpiresAt) return Promise.resolve(this.token);
    if (!this.pending) {
      this.pending = this.authenticate().finally(() => { this.pending = null; });
    }
    return this.pending;
  }

  discard(token) {
    if (this.token === token) this.token = null;
  }

  async authenticate() {
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        grant_type: 'client_credentials',
      }),
    });
    if (!res.ok) throw new Error(`Token request failed: ${res.status}`);
    const data = await res.json();
    this.token = data.access_token;
    // Refresh 60 seconds early, counted from when the token was received
    this.tokenExpiresAt = Date.now() + (data.expires_in - 60) * 1000;
    return this.token;
  }
}

// GET a data endpoint; on 401 INVALID_TOKEN, get a new token and retry once
async function apiGet(tokens, path) {
  for (let attempt = 0; ; attempt++) {
    const token = await tokens.get();
    const res = await fetch(BASE_URL + path, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(30000),
    });
    if (res.status !== 401 || attempt > 0) return res;
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    const body = isJson ? await res.json() : null;
    if (body?.error?.code !== 'INVALID_TOKEN') return res;
    tokens.discard(token);
  }
}

const tokens = new TokenCache(process.env.REFLECT_CLIENT_ID, process.env.REFLECT_CLIENT_SECRET);
const res = await apiGet(tokens, '/orgs/ABC/athletes?limit=1');
```

If the retried call returns `401` again, the function returns that response: back off before trying again. The clients under [Code examples](#section/Code-examples) also cache the token and refresh it 30 seconds early.
