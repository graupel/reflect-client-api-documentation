# Old links

Links to sections of the page this site published before (for example `#list-scans`) land on the same
content on the new page: `build/anchor-redirects.js` rewrites them using `build/legacy-anchors.json`.
`npm run test:anchors` writes this file. It opens each old link in Chromium twice: as a new page ("First
load") and as a link followed on the loaded page ("Same page").

| # | Old link | Old heading | Lands on | Heading shown | First load | Same page | Result |
|---|---|---|---|---|---|---|---|
| 1 | `#reflect-client-data-api-reference` | Reflect Client Data API Reference | page top | Reflect Client API (v1) | pass | pass | pass |
| 2 | `#table-of-contents` | Table of Contents | page top | Reflect Client API (v1) | pass | pass | pass |
| 3 | `#getting-started` | Getting Started | `#section/Guides/Quickstart` | Quickstart | pass | pass | pass |
| 4 | `#quick-start` | Quick Start | `#section/Guides/Quickstart` | Quickstart | pass | pass | pass |
| 5 | `#base-url` | Base URL | `#section/API-overview/Base-URL-and-organization-ID` | Base URL and organization ID | pass | pass | pass |
| 6 | `#your-organization-id` | Your Organization ID | `#section/API-overview/Base-URL-and-organization-ID` | Base URL and organization ID | pass | pass | pass |
| 7 | `#field-naming` | Field Naming | `#section/API-overview/Field-naming` | Field naming | pass | pass | pass |
| 8 | `#authentication-at-a-glance` | Authentication at a Glance | `#section/API-overview/Authentication` | Authentication | pass | pass | pass |
| 9 | `#authentication` | Authentication | `#section/API-overview/Authentication` | Authentication | pass | pass | pass |
| 10 | `#obtain-an-access-token` | Obtain an Access Token | `#tag/Auth/operation/obtainAccessToken` | Obtain an Access Token | pass | pass | pass |
| 11 | `#endpoints` | Endpoints | `#tag/Athletes` | Athletes | pass | pass | pass |
| 12 | `#list-athletes` | List Athletes | `#tag/Athletes/operation/listAthletes` | List Athletes | pass | pass | pass |
| 13 | `#get-athlete` | Get Athlete | `#tag/Athletes/operation/getAthlete` | Get Athlete | pass | pass | pass |
| 14 | `#list-scans` | List Scans | `#tag/Scans/operation/listScans` | List Scans | pass | pass | pass |
| 15 | `#get-scan` | Get Scan | `#tag/Scans/operation/getScan` | Get Scan | pass | pass | pass |
| 16 | `#get-measurements` | Get Measurements | `#tag/Scans/operation/getMeasurements` | Get Measurements | pass | pass | pass |
| 17 | `#get-3d-model-download-url` | Get 3D Model Download URL | `#tag/Scans/operation/getModelDownloadUrl` | Get 3D Model Download URL | pass | pass | pass |
| 18 | `#export-data` | Export Data | `#tag/Export/operation/exportData` | Export Data | pass | pass | pass |
| 19 | `#data-models` | Data Models | `#section/Data-models` | Data models | pass | pass | pass |
| 20 | `#athlete` | Athlete | `#section/Data-models/Athlete` | Athlete | pass | pass | pass |
| 21 | `#scan` | Scan | `#section/Data-models/Scan` | Scan | pass | pass | pass |
| 22 | `#test-data` | Test Data | `#section/API-overview/Test-data` | Test data | pass | pass | pass |
| 23 | `#measurements` | Measurements | `#section/API-overview/Measurements-and-units` | Measurements and units | pass | pass | pass |
| 24 | `#error-handling` | Error Handling | `#section/API-overview/Errors` | Errors | pass | pass | pass |
| 25 | `#status-codes` | Status Codes | `#section/Guides/Errors-and-retries` | Errors and retries | pass | pass | pass |
| 26 | `#error-response-format` | Error Response Format | `#section/API-overview/Errors` | Errors | pass | pass | pass |
| 27 | `#common-error-codes` | Common Error Codes | `#section/API-overview/Errors` | Errors | pass | pass | pass |
| 28 | `#rate-limits` | Rate Limits | `#section/API-overview/Rate-limits` | Rate limits | pass | pass | pass |
| 29 | `#code-examples` | Code Examples | `#section/Code-examples` | Code examples | pass | pass | pass |
| 30 | `#curl` | cURL | `#section/Code-examples/cURL` | cURL | pass | pass | pass |
| 31 | `#paging-through-results` | Paging Through Results | `#section/Guides/Pagination` | Pagination | pass | pass | pass |
| 32 | `#javascript--nodejs` | JavaScript / Node.js | `#section/Code-examples/JavaScript-Node.js` | JavaScript / Node.js | pass | pass | pass |
| 33 | `#python` | Python | `#section/Code-examples/Python` | Python | pass | pass | pass |
| 34 | `#versioning-and-compatibility` | Versioning and Compatibility | `#section/API-overview/Versioning-and-compatibility` | Versioning and compatibility | pass | pass | pass |
| 35 | `#security-best-practices` | Security Best Practices | `#section/API-overview/Security-best-practices` | Security best practices | pass | pass | pass |
| 36 | `#support` | Support | `#section/API-overview/Support` | Support | pass | pass | pass |

36 of 36 pass.
