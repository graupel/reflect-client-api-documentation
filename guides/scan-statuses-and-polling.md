## Scan statuses and polling

A scan's `scanStatus` is one of `pending`, `queued`, `processing`, `completed` or `error`. Other values may appear; treat any other value as not final. `completed` and `error` are final.

Use `measurements` only when `scanStatus` is `completed`. A scan in any other status can carry incomplete values, or values from an earlier processing run. See [Scan statuses](#section/API-overview/Scan-statuses).

**Poll for completed scans, not for every scan.** To pick up new results, call [List Scans](#tag/Scans/operation/listScans) with `status=completed` and a date window (`start_date`, `end_date`), page through the results, and de-duplicate by `scanId`.

**Scans can complete after your window has passed.** `start_date` and `end_date` filter on when the scan was created (both inclusive), not on when it completed. A scan created before your last poll can still be in progress at that poll and complete later, so a window that only moves forward can miss it. Either:

- keep the IDs of scans you saw in a non-final status, and check each with [Get Scan](#tag/Scans/operation/getScan) until it is `completed` or `error`; or
- start each poll's window at the creation time of the oldest scan that wasn't final at your last poll.

**Poll with backoff.** Wait between polls, for example a few minutes, and wait longer when nothing has changed. Requests are limited to 1,000 per 5 minutes per client IP address, token and data requests together; stay well inside that. See [Rate limits](#section/API-overview/Rate-limits).

**3D models.** [Get 3D Model Download URL](#tag/Scans/operation/getModelDownloadUrl) can return a URL before `scanStatus` is `completed`, and `MODEL_FILE_NOT_FOUND` can mean that the file doesn't exist yet. Request the model once the scan is `completed`, and try again later if the file isn't there yet.

**IDs are opaque.** Scan and athlete IDs are opaque strings. Don't parse them or rely on their format.
