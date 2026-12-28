## Re-syncing after scans are reprocessed

Measurement values can change after a scan completes, for example when a scan is reprocessed. Responses don't flag the change. See [Updated values](#section/API-overview/Updated-values).

If we tell you that scans were reprocessed, re-pull the period we tell you about. The period is when the scans were recorded. Use either:

- [List Scans](#tag/Scans/operation/listScans) with `start_date` and `end_date`. Both are inclusive, and a date without a time is treated as midnight at the start of that day, so to include a whole day, pass the following day as `end_date` or use a full timestamp.
- [Export Data](#tag/Export/operation/exportData) with `filters.date_range`. `start` and `end` are both inclusive, with the same date rule, so set `end` to the first day after the period. For example, all of March 2026 is `"start": "2026-03-01", "end": "2026-04-01"`.

**Replace, don't merge.** Upsert each scan by its ID (`scanId`, or `scan_id` in export rows), and replace the whole stored `measurements` object rather than merging keys into it: a re-pulled scan can have keys that the old values lacked, and lack keys that they had. Because both ends of a range are inclusive, a scan recorded exactly at midnight can appear in two adjacent ranges; upserting handles that.

**Test scans.** `scans` export rows don't carry a test flag. To exclude test scans, use `isTestScan` from List Scans for the same period and skip those IDs. See [Test data](#section/API-overview/Test-data).

This uses the Python client from [Code examples](#section/Code-examples) to re-pull March 2026 as JSON:

```python
rows = api.export_data(
    "ABC",
    data_type="scans",
    fmt="json",
    filters={"date_range": {"start": "2026-03-01", "end": "2026-04-01"}},
)
stored = {}  # your own store, keyed by scan ID
for row in rows:
    stored[row["scan_id"]] = row  # replaces the whole row, measurements included
```
