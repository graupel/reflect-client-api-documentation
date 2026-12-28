## Errors and retries

Handle each response from the data endpoints by its HTTP status first. The [Errors](#section/API-overview/Errors) section lists the body formats and every `error.code`.

| Status | Meaning | What to do |
|---|---|---|
| `200` | Success | Use the response. |
| `400` | The request is invalid, for example `INVALID_PAGINATION`, `INVALID_JSON` or an export `data_type` or `format` that isn't allowed | Fix the request. Don't retry it unchanged. |
| `401` `MISSING_AUTH` | No `Authorization` header, or one that doesn't start with `Bearer ` | Fix the header. |
| `401` `INVALID_TOKEN` | The token is expired, malformed or not accepted | Request a new token and retry once. If that is also rejected, back off and retry later; contact support if it continues. |
| `403` with a JSON body | Permission error, such as `ORG_ACCESS_DENIED`, `ATHLETE_ACCESS_DENIED` or `SCAN_ACCESS_DENIED` | Don't retry. Check the `org_id` and the IDs in the path. |
| `403` whose body isn't JSON | Rate-limit rejection | Back off (for example 30 s, 60 s, 120 s) and retry. |
| `404` | `ROUTE_NOT_FOUND` (no endpoint matches the method and path), or no such resource: `ATHLETE_NOT_FOUND`, `SCAN_NOT_FOUND`, `MODEL_FILE_NOT_FOUND` | Check the method, path and ID. `MODEL_FILE_NOT_FOUND` can mean the 3D model file doesn't exist yet: request it again later. |
| `405` | `HEAD` request (empty body) | Use `GET`. |
| `406` | The `Accept` header doesn't allow `application/json` | Send `Accept: application/json`, or omit the header. |
| `5xx` | Server error, with any body; it may not be JSON | Retry with backoff. |

The token endpoint has its own error format, `{"message": "..."}`; see [Auth and token caching](#section/Guides/Auth-and-token-caching).

**Reading an error.**

1. Classify by status.
2. Parse the body as JSON only when `Content-Type` is `application/json`. Rate-limit rejections, `405` and some `5xx` responses aren't JSON.
3. Act on `error.code`, not on the message text, which can change.

**What to retry.**

- `5xx` and a `403` whose body isn't JSON: retry with exponential backoff and random jitter, and cap the number of attempts. If a `5xx` continues, contact support.
- `401 INVALID_TOKEN`: once, after requesting a new token.
- Any other `4xx`: don't retry the same request; fix it first.

**Timeouts.** Set request timeouts of about 30 seconds. Exports aren't paginated, so if an [Export Data](#tag/Export/operation/exportData) call times out, split it into smaller date ranges.

**Contacting support.** Include the value of the response's `X-Request-Id` header, the method and path, the status and `error.code`, and the `error.timestamp`. Never include your token or credentials. See [Request IDs](#section/API-overview/Request-IDs) and [Support](#section/API-overview/Support).

This helper backs off on a rate-limit `403` and returns every other response, including a permission `403` with a JSON body:

```javascript
async function fetchWithRetry(url, options, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const response = await fetch(url, options);
    if (response.status !== 403) return response;
    const isJson = (response.headers.get('content-type') || '').includes('application/json');
    if (isJson) return response; // a real permission error — do not retry

    const delay = Math.pow(2, attempt) * 30000; // 30 s, 60 s, 120 s
    await new Promise(r => setTimeout(r, delay));
  }
  throw new Error('Rate limit: max retries exceeded');
}
```
