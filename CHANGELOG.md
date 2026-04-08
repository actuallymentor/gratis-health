# Changelog

## [0.5.1] - 2026-04-08

### Added
- use_alerts hook tests (8 tests) covering all CRUD ops and evaluation merging
- use_provider hook tests (8 tests) covering connection lifecycle and isolation

### Fixed
- Replace all inline styles with styled-components for spec compliance (84e8a74)
- Use destructuring in check_worker test per linter preference (84e8a74)

## [0.5.0] - 2026-04-08

### Added
- URL state for alert editing via use-query-params (?edit=<id> deep-linking)
- Web Worker integration for foreground alert evaluation (offloads computation)
- fetch_alert_data export in runner module for data/evaluation separation

### Fixed
- Notification toggle now re-reads permission after prompt (prevents enabling when denied)

## [0.4.2] - 2026-04-08

### Added
- Provider name shown in AlertCard sentences (e.g. "Heart Rate (Oura Ring)")
- use_alerts hook now exports load_alerts, set_evaluation, merge_evaluations
- Notification permission denied state shows guidance and disables Enable button
- Minimum 3 data points required for z-score evaluation (prevents meaningless stats)

### Fixed
- body_temp_dev unit changed from °C to C to match spec
- Notification toggle no longer silently fails when browser permission is denied
- SW evaluate_alert_sw now requires 3 data points (matches foreground logic)

### Tests
- 48 new tests across 8 files (399 total) covering essential user path gaps
- Stats module: NaN, Infinity, negative values, zero current value
- Alert runner: current_value=0, notification direction, fetch_metric errors, null providers
- OAuth callback: scope parsing, special chars, empty sessionStorage, URL hash cleanup
- Alert scheduler: multiple red alerts toasting, disabled alert filtering, interval registration
- AlertForm: custom lookback validation, sigma type coercion, edit mode prefill, min/max attrs
- Alert store: corrupted JSON, missing keys, non-existent alert removal
- Scheduler module: boundary timing, midnight evaluations, undefined evaluations
- DashboardPage: mixed evaluation states, enabled/disabled filtering, grey tiles, timestamp display

## [0.4.1] - 2026-04-08

### Added
- 76 new tests across 9 files (348 total): IndexedDB, use_metrics, use_notification_permission, use_providers, NavBar, EmptyState, Button, Tile, StatusDot
- IndexedDB module test coverage with fake-indexeddb (store, query, prune, alerts, evaluations, settings)

### Fixed
- Font fallback stack simplified to match spec (`system-ui, sans-serif` only)

## [0.4.0] - 2026-04-08

### Added
- Provider icon in dashboard metric tile headers (spec 6.1 compliance)
- Dynamic Periodic Background Sync minInterval computed from alert check times
- SW re-registers periodic sync when alerts are created, updated, or deleted
- "No active alerts" dashboard state when all alerts are disabled
- AlertsPage test suite (14 tests) covering CRUD, edit mode, and navigation
- Provider icon tests for MetricTile, registry, and Oura module

### Fixed
- Dashboard empty state now distinguishes "no alerts" from "all disabled"
- SW periodic sync minInterval no longer hardcoded to 1 hour (spec 7.2)

## [0.3.3] - 2026-04-07

### Added
- 82 new tests across 7 new test files (254 total)
- Test coverage for DashboardPage, AlertCard, MetricTile, SettingsPage, ProviderCard, Sparkline, use_alert_scheduler

### Fixed
- foreground evaluations now persisted to IndexedDB (prevents duplicate SW notifications)
- storage barrel export missing save_evaluation_to_idb, load_evaluations_from_idb, save_setting_to_idb, load_setting_from_idb
- sparkline color now reflects alert status (green/orange/red/grey) instead of always accent
- AlertCard toggle touch target expanded to 44x44px (was 44x24px)
- in-app toast now matches spec notification format (includes value, unit, direction, mean)

## [0.3.2] - 2026-04-07

### Fixed
- add favicon link to prevent 404 console error on every page load
- fix navbar text clipping on mobile by adding flex-wrap
- fix alert card layout on narrow screens — actions wrap to own row

## [0.3.1] - 2026-04-07

### Added
- 72 new tests across 7 new files and 1 extended file (172 total)
- Test coverage for settings_store, alert runner pipeline, Oura API, token validation
- Component tests for AlertForm, OAuthCallbackHandler, TokenExpiryBanner
- merge_evaluations tests in alert_store

## [0.3.0] - 2026-04-07

### Added
- IndexedDB v2 schema with evaluations and settings_sync stores for SW communication
- Service worker persists evaluation results to IndexedDB after background checks
- Service worker posts EVALUATIONS_UPDATED messages to active foreground clients
- Foreground app listens for SW messages and merges evaluation results into Zustand store
- Alert store enriches IDB-saved alerts with metric_label and unit for SW notifications
- Settings store syncs notifications_enabled preference to IndexedDB for SW access
- Variable font loading (Montserrat wght@100..900, Nunito wght@200..1000)

### Fixed
- SW notification format now matches spec (includes metric label, current value, unit, and mean)
- SW deduplicates daily alert checks to prevent duplicate notifications
- SW respects notifications_enabled setting before sending browser notifications
- SW updates last_background_check timestamp in IndexedDB after checks
- Foreground toast notifications now show human-readable metric label instead of raw metric_id
- Foreground alert runner checks notifications_enabled setting before sending notifications
- Foreground browser notifications now include app icon (/assets/logo192.png)

## [0.2.2] - 2026-04-07

### Fixed
- Expired provider tokens no longer disconnected on startup — preserves expired UI state
- Unknown routes now redirect to dashboard instead of showing blank page

## [0.2.1] - 2026-04-07

### Added
- Vitest test suite with 100 unit tests across 9 test files
- Test coverage for stats, alert evaluation, alert scheduler, localStorage, provider registry, Oura fetch_metric, notifications, alert_store, provider_store

## [0.2.0] - 2026-04-07

### Added
- Service Worker with Periodic Background Sync + setInterval fallback for background alert checks
- PWA icon assets (logo192.png, logo512.png) for installability
- Token validation on app startup and before each data fetch
- Custom lookback period option in alert creation form
- Data freshness indicator on dashboard metric tiles
- Edit alert UI with pre-filled form and save/cancel actions
- Expired provider tiles show orange status with reconnect prompt on dashboard
- 1-sigma band visualization in sparkline charts alongside threshold band
- Evaluation results persisted to localStorage (survive page refresh)
- Expired state indicator with reconnect button on Settings page provider cards

### Fixed
- Resting HR metric extracted wrong field from Oura API (`contributors.resting_heart_rate` → `average_heart_rate`)
- OAuth scope parameter not URL-encoded, causing potential auth failures
- Data pruning now uses dynamic retention (longest lookback + 30 days) instead of hardcoded 120 days

## [0.1.0] - 2026-04-07

### Added
- Client-side PWA with Vite, React 19, and styled-components
- Oura Ring provider with OAuth implicit flow and 7 biometric metrics
- Modular provider architecture for future wearable integrations
- Statistical alert engine with z-score evaluation (mean, std dev, sigma thresholds)
- Sentence-style alert creation form ("If HRV is more than 2σ from its mean...")
- Dashboard with traffic-light metric tiles (green/orange/red) and SVG sparklines
- IndexedDB persistence for historical metric data with incremental sync
- localStorage persistence for tokens, alerts, and settings
- Zustand stores for provider, alert, and settings state
- Browser Notifications API integration with permission management
- Foreground alert scheduler (60s check interval)
- Token expiry tracking with 3-day warning banners
- Dark theme with fluid typography and responsive grid layout
- PWA manifest and service worker for offline app shell caching
