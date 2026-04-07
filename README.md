# Gratis Health Monitor

Client-side PWA for connecting wearable devices and setting statistical alerts on biometric data. No backend, no accounts — runs entirely in the browser.

## Features

- **Oura Ring integration** — connect via OAuth, monitor heart rate, HRV, sleep score, readiness, SpO2, resting HR, and temperature deviation
- **Statistical alerts** — z-score based alerting with configurable sigma thresholds and lookback windows
- **Traffic-light dashboard** — green/orange/red metric tiles with sparkline charts
- **Browser notifications** — get alerted when metrics drift outside normal range
- **Offline-capable** — PWA with service worker caching

## Getting Started

```bash
# Install dependencies
npm install

# Set up your Oura client ID
cp .env.example .env
# Edit .env with your Oura developer app client_id

# Start dev server
npm run dev

# Build for production
npm run build
```

## Tech Stack

React 19 · Vite · Zustand · styled-components · IndexedDB · Web Notifications API
