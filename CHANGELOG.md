# Changelog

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
