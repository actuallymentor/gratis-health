# Changelog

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
