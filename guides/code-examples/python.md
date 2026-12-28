## Python

A minimal client using the `requests` library (Python 3.10 or later).

```python
import requests
from datetime import datetime, timedelta


class ReflectAPIError(Exception):
    """Raised for non-2xx responses. `code` is the API error code, e.g. SCAN_NOT_FOUND."""

    def __init__(self, status: int, code: str | None, message: str):
        super().__init__(" ".join(str(p) for p in (status, code, message) if p))
        self.status, self.code, self.message = status, code, message


class ReflectAPI:
    """Lightweight client for the Reflect Client Data API."""

    BASE = "https://prod-wl.fitmatch.io/reflect"
    TIMEOUT = 30  # seconds

    def __init__(self, client_id: str, client_secret: str):
        self.client_id = client_id
        self.client_secret = client_secret
        self._token: str | None = None
        self._expires_at: datetime = datetime.min

    # --- auth ---

    def _ensure_token(self):
        if self._token and datetime.now() < self._expires_at:
            return
        resp = requests.post(
            f"{self.BASE}-auth/client-credentials",
            json={
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                "grant_type": "client_credentials",
            },
            timeout=self.TIMEOUT,
        )
        if not resp.ok:
            try:
                message = resp.json().get("message", "")
            except ValueError:
                message = resp.text
            raise ReflectAPIError(resp.status_code, None, f"authentication failed: {message}")
        data = resp.json()
        self._token = data["access_token"]
        # Refresh 30 seconds early so a token never expires mid-request
        self._expires_at = datetime.now() + timedelta(seconds=data["expires_in"] - 30)

    # --- one place for every API call ---

    def _request(self, method: str, path: str, **kwargs):
        self._ensure_token()
        resp = requests.request(
            method,
            f"{self.BASE}/client/v1{path}",
            headers={"Authorization": f"Bearer {self._token}"},
            timeout=self.TIMEOUT,
            **kwargs,
        )
        is_json = "application/json" in resp.headers.get("Content-Type", "")
        if not resp.ok:
            # Data endpoints return {"error": {"code", "message"}}; rate-limit responses are not JSON
            error = resp.json().get("error", {}) if is_json else {}
            code = error.get("code") or ("RATE_LIMITED" if resp.status_code == 403 else None)
            raise ReflectAPIError(resp.status_code, code, error.get("message", resp.reason))
        return resp.json() if is_json else resp.text

    # --- athletes ---

    def list_athletes(self, org_id: str, **params) -> dict:
        return self._request("GET", f"/orgs/{org_id}/athletes", params=params)

    def list_all_athletes(self, org_id: str, **params) -> list[dict]:
        """Fetch every athlete, one page at a time."""
        athletes, offset = [], 0
        while True:
            page = self.list_athletes(org_id, **params, limit=100, offset=offset)
            athletes.extend(page["athletes"])
            if not page["pagination"]["has_more"]:
                return athletes
            offset += page["pagination"]["limit"]

    def get_athlete(self, org_id: str, athlete_id: str) -> dict:
        return self._request("GET", f"/orgs/{org_id}/athletes/{athlete_id}")

    # --- scans ---

    def list_scans(self, org_id: str, **params) -> dict:
        return self._request("GET", f"/orgs/{org_id}/scans", params=params)

    def get_scan(self, org_id: str, scan_id: str) -> dict:
        return self._request("GET", f"/orgs/{org_id}/scans/{scan_id}")

    # --- measurements ---

    def get_measurements(self, org_id: str, scan_id: str, types: str | None = None) -> dict:
        params = {"types": types} if types else {}
        return self._request("GET", f"/orgs/{org_id}/scans/{scan_id}/measurements", params=params)

    # --- 3D model ---

    def get_model_url(self, org_id: str, scan_id: str, extension: str = "pcd") -> dict:
        return self._request("GET", f"/orgs/{org_id}/scans/{scan_id}/model/url",
                             params={"extension": extension})

    # --- export ---

    def export_data(self, org_id: str, data_type: str, fmt: str = "json",
                    filters: dict | None = None) -> list | str:
        """Returns a list of rows for JSON."""
        body = {"data_type": data_type, "format": fmt}
        if filters:
            body["filters"] = filters
        return self._request("POST", f"/orgs/{org_id}/export", json=body)


# --- Usage ---

api = ReflectAPI("YOUR_CLIENT_ID", "YOUR_CLIENT_SECRET")

# List athletes
data = api.list_athletes("ABC", limit=100, sort="last_name", order="asc")
for athlete in data["athletes"]:
    print(athlete["firstName"], athlete["lastName"])

# Every athlete in the organization, excluding test profiles
everyone = [a for a in api.list_all_athletes("ABC") if not a["isTestAthlete"]]

# Get a single scan — includes operatorName and customId
scan_data = api.get_scan("ABC", "5bb5e4d3-005d-4f30-8ce2-616a4b2d1825")
scan = scan_data["scan"]
print(scan["operatorName"])  # "Jane Trainer"
print(scan["customId"])       # "PT-00451"

# Export all completed scans for Q1 2026 (end is the day after the period)
rows = api.export_data(
    "ABC",
    data_type="scans",
    filters={
        "date_range": {"start": "2026-01-01", "end": "2026-04-01"},
        "status": "completed",
    },
)

# Handle errors by code
try:
    api.get_scan("ABC", "00000000-0000-0000-0000-000000000000")
except ReflectAPIError as err:
    if err.code == "SCAN_NOT_FOUND":
        print("No such scan")
    else:
        raise
```
