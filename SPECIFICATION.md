# Gratis Health Monitor — Specification

> A client-side PWA for connecting wearable devices and setting statistical alerts on biometric data.

---

## 1. Overview

Gratis Health Monitor is a **progressive web app** that runs entirely in the browser with **no backend**. Users connect wearable devices via OAuth, define statistical alerts on biometric metrics, and receive browser notifications when values drift outside their expected range.

The dashboard presents a traffic-light view of monitored metrics — green, orange, or red — depending on how far each value deviates from its historical mean.

### Core Principles

- **Client-side only** — no server, no database, no user accounts. All state lives in the browser (localStorage / IndexedDB).
- **Modular wearable architecture** — the first integration is the **Oura Ring**, but the system is designed so new wearable providers can be added without touching core logic.
- **Single-user, single-browser** — the app runs on one device. There is no concept of authentication beyond the OAuth connections to wearable APIs.

---

## 2. Tech Stack

| Concern | Choice |
|---|---|
| Framework | React (client-side only, no SSR) |
| Bundler | Vite |
| Language | JavaScript (no TypeScript) |
| Routing | `react-router` (BrowserRouter) |
| URL state | `use-query-params` |
| Global state | `zustand` |
| Styling | `styled-components` |
| Notifications | `react-hot-toast` (in-app), Web Notifications API (push) |
| Utilities | `mentie` |
| Background work | Service Worker (Periodic Background Sync API with `setTimeout` fallback) |
| Persistence | localStorage (tokens, settings), IndexedDB (historical metric data) |
| Linting | `airier` scaffold |

### Fonts & Design Tokens

- **Accent:** `#7ec0d0`
- **Heading font:** `"Montserrat Variable", system-ui, sans-serif` (weight 500)
- **Body font:** `"Nunito Variable", system-ui, sans-serif`
- Fluid typography via `clamp()`. Body: `clamp(1rem, 0.9rem + 0.5vw, 1.25rem)`.
- Spacing scale: `--space-xs` through `--space-3xl` (0.25rem to 4rem).
- Minimum touch targets: 44x44px.

---

## 3. Architecture

### 3.1 File Structure

```
src/
  components/
    atoms/           # Stateless UI primitives (Tile, Badge, Icon, etc.)
    molecules/       # Stateful composites (AlertCard, MetricTile, OAuthButton, etc.)
    pages/           # Route-level views (DashboardPage, AlertsPage, SettingsPage)
  hooks/             # Custom React hooks (use_alerts, use_metrics, use_provider, etc.)
  modules/
    providers/       # Wearable provider modules (see 3.2)
    alerts/          # Alert evaluation engine
    stats/           # Statistical functions (mean, std deviation, z-score)
    notifications/   # Browser Notification API wrapper
    storage/         # localStorage + IndexedDB abstraction
  routes/
    Routes.jsx       # Route definitions
  stores/            # Zustand stores (alert_store, metric_store, provider_store)
  workers/
    check_worker.js  # Service worker for background alert checks
  App.jsx
  index.jsx
  index.css
public/
  manifest.json      # PWA manifest
  sw.js              # Service worker registration entry
  assets/
```

### 3.2 Provider Module Interface

Each wearable integration is a **provider module** that exports a standard interface. This is the seam that makes the system extensible.

```js
// modules/providers/oura/index.js

export default {

  // Unique key for this provider
  id: `oura`,

  // Display name shown in the UI
  name: `Oura Ring`,

  // Available metrics this provider can supply
  metrics: [
    { id: `heart_rate`,     label: `Heart Rate`,     unit: `bpm` },
    { id: `hrv`,            label: `HRV (rMSSD)`,    unit: `ms`  },
    { id: `readiness`,      label: `Readiness Score`, unit: ``    },
    { id: `sleep_score`,    label: `Sleep Score`,     unit: ``    },
    { id: `resting_hr`,     label: `Resting HR`,     unit: `bpm` },
    { id: `spo2`,           label: `SpO2`,           unit: `%`   },
    { id: `body_temp_dev`,  label: `Temp Deviation`, unit: `C`   },
  ],

  // OAuth configuration
  oauth: {
    authorize_url: `https://cloud.ouraring.com/oauth/authorize`,
    response_type: `token`,  // Implicit flow for client-side apps
    scopes: [`daily`, `heartrate`, `spo2`, `session`],
  },

  // Fetch metric data for a date range — returns normalized data points
  fetch_metric: async ({ metric_id, start_date, end_date, access_token }) => { ... },

  // Check whether the stored token is still valid
  validate_token: async ( access_token ) => { ... },
}
```

Adding a new wearable (e.g. Garmin, Whoop, Fitbit) means creating a new module that satisfies this interface and registering it in a provider registry.

### 3.3 Data Flow

```
Wearable API  --->  Provider Module  --->  Normalized Data Points  --->  IndexedDB
                                                                            |
                                                       Alert Engine  <------+
                                                           |
                                              +------------+------------+
                                              |                         |
                                        Dashboard UI            Notifications
                                     (green/orange/red)      (browser push)
```

---

## 4. OAuth & Token Management

### 4.1 Flow

Since the app has **no backend**, it uses the **OAuth 2.0 Implicit Grant** flow:

1. User clicks "Connect Oura Ring" in the settings page.
2. App redirects to `https://cloud.ouraring.com/oauth/authorize` with `response_type=token`, `client_id`, requested `scope`, and a `redirect_uri` pointing back to the app.
3. After consent, Oura redirects back with the access token in the URL **fragment** (`#access_token=...&expires_in=...`).
4. App parses the fragment, stores the token and expiry in localStorage, and clears the URL.

### 4.2 Token Storage

```js
// localStorage schema
{
  "providers": {
    "oura": {
      "access_token": "...",
      "expires_at": 1720000000000,   // ms timestamp
      "scopes": ["daily", "heartrate", "spo2", "session"]
    }
  }
}
```

### 4.3 Token Lifecycle

- The Oura implicit flow issues tokens valid for **~30 days**.
- There are **no refresh tokens** in the implicit flow.
- The app tracks `expires_at` and shows a soft warning in the dashboard 3 days before expiry ("Oura connection expires soon — reconnect").
- On expiry, the provider tile turns orange with a reconnect prompt.
- Token validation happens on app load and before each data fetch.

---

## 5. Alert System

### 5.1 Alert Structure

An alert is defined by:

| Field | Type | Description |
|---|---|---|
| `id` | `string` | UUID |
| `provider_id` | `string` | e.g. `oura` |
| `metric_id` | `string` | e.g. `hrv`, `heart_rate` |
| `threshold_sigma` | `number` | Number of standard deviations from the mean (e.g. `2`) |
| `lookback_days` | `number` | Historical window to compute mean and std dev (e.g. `7`, `30`) |
| `check_time` | `string` | Time of day to evaluate, in `HH:mm` 24h format (e.g. `11:00`) |
| `enabled` | `boolean` | Whether the alert is active |
| `created_at` | `number` | Timestamp |

### 5.2 Alert Creation UI

The alert form reads like a sentence:

> **If** `[metric dropdown]` **is more than** `[sigma input]` **standard deviations from its mean over the past** `[lookback dropdown]`, **check at** `[time picker]` **and notify me.**

- The **metric dropdown** is dynamically populated from all connected providers' metric lists.
- The **lookback dropdown** offers presets: 7 days, 14 days, 30 days, 90 days — with a custom option.
- The **sigma input** defaults to `2` with a range of `1` to `4` in `0.5` increments.
- The **time picker** defaults to `09:00`.

### 5.3 Alert Evaluation

When an alert is checked (at the configured `check_time`):

1. **Fetch** the historical data for the metric over the `lookback_days` window from IndexedDB (fetching from the API if stale).
2. **Compute** the mean and standard deviation of the historical data points.
3. **Fetch** the latest available value for the metric.
4. **Calculate** the z-score: `z = |current - mean| / std_dev`.
5. **Classify** the status:
   - `green` — z-score < 1.0 (within normal range)
   - `orange` — z-score >= 1.0 and < `threshold_sigma` (elevated but below trigger)
   - `red` — z-score >= `threshold_sigma` (alert triggered)
6. **Persist** the evaluation result to the store.
7. If `red` — fire a browser notification.

### 5.4 Statistics Module

Located at `src/modules/stats/`:

```js
/**
 * Compute mean of an array of numbers
 * @param {number[]} values
 * @returns {number}
 */
export const compute_mean = ( values ) => { ... }

/**
 * Compute population standard deviation
 * @param {number[]} values
 * @returns {number}
 */
export const compute_std_dev = ( values ) => { ... }

/**
 * Compute z-score of a value relative to a dataset
 * @param {number} value - The current value
 * @param {number[]} history - Historical values
 * @returns {{ z_score: number, mean: number, std_dev: number }}
 */
export const compute_z_score = ( value, history ) => { ... }
```

---

## 6. Dashboard

### 6.1 Layout

The dashboard is the app's home screen. It displays one **metric tile** per active alert.

Each tile shows:

- **Metric name** and **provider icon** (top left)
- **Current value** with unit (center, large)
- **Status color** — the tile background shifts between green, orange, and red
- **Sparkline** — a mini line chart of the metric over the lookback period, with the mean line and sigma bands visualized
- **Last checked** timestamp (bottom)

Tiles are arranged in a responsive grid (CSS Grid, auto-fill, min 280px).

### 6.2 Color Mapping

| Status | Background | Meaning |
|---|---|---|
| Green | `hsla(145, 50%, 40%, 0.15)` | Value within normal range (z < 1.0) |
| Orange | `hsla(35, 80%, 50%, 0.15)` | Elevated but below threshold (1.0 <= z < sigma) |
| Red | `hsla(0, 65%, 50%, 0.15)` | Threshold exceeded — alert triggered |
| Grey | `hsla(0, 0%, 50%, 0.1)` | No data or provider disconnected |

The tile border uses a solid version of the same hue for a sharp, defined edge (per design principles: clear boundaries over gradients).

### 6.3 Empty States

- **No providers connected:** a single card prompting the user to connect a wearable.
- **Provider connected, no alerts:** a card prompting the user to create their first alert.

---

## 7. Notifications

### 7.1 Browser Notifications

The app uses the [Web Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API) to deliver alerts.

- On first alert creation, prompt the user for notification permission.
- Notifications include: metric name, current value, how many sigmas away, and the threshold.
- Example: *"HRV Alert — Your HRV is 38ms, which is 2.4 standard deviations below your 30-day mean of 52ms."*

### 7.2 Background Checks via Service Worker

A service worker handles alert evaluation when the tab is not focused:

- **Primary mechanism:** [Periodic Background Sync API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Periodic_Background_Sync_API) — register a sync with `minInterval` matching the nearest alert check time.
- **Fallback:** When Periodic Background Sync is unavailable (limited browser support), use a `setInterval` loop inside the service worker that wakes every 60 seconds to check if any alert's `check_time` has passed since the last evaluation.
- **Constraint acknowledgment:** Background execution is best-effort. Browsers may throttle or suspend service workers. The dashboard header shows "Last background check: [time]" so the user can see if checks are running.

### 7.3 In-App Toast Notifications

When the app is in the foreground, alert triggers also produce a `react-hot-toast` notification for immediate visibility.

---

## 8. Data Persistence

### 8.1 localStorage

Used for small, frequently accessed data:

| Key | Contents |
|---|---|
| `providers` | Connected provider tokens and metadata |
| `alerts` | Array of alert definitions |
| `settings` | User preferences (notification settings, theme) |

### 8.2 IndexedDB

Used for larger, historical metric data:

- **Store:** `metric_data`
- **Key path:** `[provider_id, metric_id, timestamp]`
- **Schema:** `{ provider_id, metric_id, timestamp, value }`
- **Retention:** Data older than the longest active lookback window + 30 days is periodically pruned.
- Data is fetched from the wearable API and cached here. Subsequent evaluations read from IndexedDB and only fetch new data since the last sync.

---

## 9. Pages & Routes

| Route | Page | Description |
|---|---|---|
| `/` | `DashboardPage` | Metric tiles grid, alert status overview |
| `/alerts` | `AlertsPage` | List, create, edit, and delete alerts |
| `/alerts/new` | `AlertsPage` (create mode) | Alert creation form |
| `/settings` | `SettingsPage` | Manage connected providers, notification preferences |
| `/settings/connect/:provider_id` | `SettingsPage` | OAuth redirect handler for a specific provider |

---

## 10. PWA Configuration

### manifest.json

```json
{
  "name": "Gratis Health Monitor",
  "short_name": "Gratis Health Monitor",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#0f0f0f",
  "theme_color": "#7ec0d0",
  "icons": [
    { "src": "/assets/logo192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/assets/logo512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### Service Worker Scope

- Caches app shell (HTML, CSS, JS bundles) for offline access to the dashboard.
- Does **not** cache API responses (they must be fresh).
- Handles periodic alert evaluation in the background.

---

## 11. Oura-Specific Implementation Notes

### API Base URL

`https://api.ouraring.com`

### Endpoints Used

| Metric | Endpoint | Key Fields |
|---|---|---|
| Heart Rate | `GET /v2/usercollection/heartrate` | `bpm`, `timestamp`, `source` |
| HRV | `GET /v2/usercollection/sleep` | `average_hrv`, `hrv.items[]` |
| Readiness | `GET /v2/usercollection/daily_readiness` | `score` |
| Sleep Score | `GET /v2/usercollection/daily_sleep` | `score` |
| Resting HR | `GET /v2/usercollection/daily_sleep` | `average_heart_rate` |
| SpO2 | `GET /v2/usercollection/daily_spo2` | `spo2_percentage.average` |
| Temp Deviation | `GET /v2/usercollection/daily_readiness` | `temperature_deviation` |

### Rate Limits

- 5,000 requests per 5-minute window.
- The app batches fetches and caches aggressively in IndexedDB to stay well under limits.

### Caveats

- **No refresh tokens** in implicit flow. Tokens last 30 days, then the user must reconnect.
- **Data depends on phone sync.** If the user hasn't opened the Oura app on their phone, new data may not be available in the API. The dashboard should indicate data freshness.
- **HRV is only available during sleep.** There is no standalone daytime HRV endpoint. The app fetches HRV from the sleep endpoint and uses `average_hrv` or the 5-minute interval array depending on granularity needs.
- **Oura Membership required.** Gen3/Ring4 users need an active membership for API access.
- **Client ID registration.** An Oura developer application must be registered at `https://cloud.ouraring.com/oauth/applications`. The `client_id` is embedded in the app. The default limit is 10 authorized users (sufficient for personal use).
- **Pagination.** All list endpoints return paginated results. The data fetch layer must follow `next_token` until exhausted.

---

## 12. Future Considerations

These are out of scope for v1 but inform architectural decisions:

- **Additional providers** — Garmin, Whoop, Fitbit, Apple Health (via export). The provider module interface (section 3.2) is the integration point.
- **Compound alerts** — alerts that combine metrics across providers (e.g. "if HRV is low AND sleep score is below 70").
- **Data export** — CSV or JSON export of historical metric data from IndexedDB.
- **Theming** — dark/light mode toggle (v1 ships dark-first).
