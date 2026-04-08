import { fetch_metric } from './fetch_metric.js'
import { validate_token } from './validate_token.js'

export default {

    // Unique key for this provider
    id: `oura`,

    // Display name shown in the UI
    name: `Oura Ring`,

    // Provider icon SVG (inline, 20x20 viewBox)
    icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="3.5"/></svg>`,

    // Available metrics this provider can supply
    metrics: [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm` },
        { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms` },
        { id: `readiness`, label: `Readiness Score`, unit: `` },
        { id: `sleep_score`, label: `Sleep Score`, unit: `` },
        { id: `resting_hr`, label: `Resting HR`, unit: `bpm` },
        { id: `spo2`, label: `SpO2`, unit: `%` },
        { id: `body_temp_dev`, label: `Temp Deviation`, unit: `\u00B0C` },
    ],

    // OAuth configuration
    oauth: {
        authorize_url: `https://cloud.ouraring.com/oauth/authorize`,
        response_type: `token`,
        scopes: [ `daily`, `heartrate`, `spo2`, `session` ],
    },

    // Fetch metric data for a date range
    fetch_metric,

    // Check whether the stored token is still valid
    validate_token,

}
