## Pagination

[List Athletes](#tag/Athletes/operation/listAthletes) and [List Scans](#tag/Scans/operation/listScans) return one page per call:

- `limit`: items per page, default `50`, max `100`. A `limit` above `100` is treated as `100`.
- `offset`: items to skip, default `0`.
- `pagination` in the response: `limit` (the page size used), `offset`, `total` and `has_more`.

To fetch everything, advance `offset` by `pagination.limit` until `pagination.has_more` is `false`. Request pages one after another, not in parallel: parallel requests add load and count toward the [rate limit](#section/API-overview/Rate-limits).

**Offsets are positions, not cursors.** With the default order (`created_at`, newest first), records created while you page shift later items to higher offsets, so the same item can appear on two pages. For scans, bound the pull with `end_date` (for example the time you started), and de-duplicate by `scanId`. For athletes, de-duplicate by `athleteId`.

Unrecognized `sort` or `order` values fall back to the defaults (`created_at` and `desc`), so check the spelling if results come back in an order you didn't expect.

For bulk pulls, use [Export Data](#tag/Export/operation/exportData) instead of paging. Exports aren't paginated, so split a large pull into smaller date ranges.

This loop fetches every athlete with cURL and `jq`:

```bash
OFFSET=0
while : ; do
  PAGE=$(curl -s "https://prod-wl.fitmatch.io/reflect/client/v1/orgs/ABC/athletes?limit=100&offset=$OFFSET" \
    -H "Authorization: Bearer $TOKEN")
  echo "$PAGE" | jq -c '.athletes[]'
  [ "$(echo "$PAGE" | jq -r '.pagination.has_more')" = "true" ] || break
  OFFSET=$((OFFSET + 100))
done
```

The loop requests `limit=100`, so it advances `offset` by `100`. The JavaScript and Python clients under [Code examples](#section/Code-examples) include a `listAllAthletes` / `list_all_athletes` helper that does the same thing.
