/**
 * Background alert check worker
 *
 * This runs in a Web Worker context (not a service worker) to perform
 * alert evaluations without blocking the main thread.
 *
 * Communication is via postMessage:
 *   Main -> Worker: { type: 'CHECK_ALERTS', alerts: [...], providers: {...} }
 *   Worker -> Main: { type: 'ALERT_RESULT', alert_id: '...', result: {...} }
 */

import { evaluate_alert } from '../modules/alerts/evaluate.js'

self.addEventListener( `message`, async ( event ) => {

    const { type, alerts } = event.data

    if( type !== `CHECK_ALERTS` ) return

    for( const alert of alerts ) {
        // In the worker context, we evaluate with the data passed from the main thread
        // The main thread handles data fetching; we just do computation
        if( alert.history_values && alert.current_value != null ) {

            const result = evaluate_alert(
                { threshold_sigma: alert.threshold_sigma },
                alert.history_values,
                alert.current_value,
            )

            self.postMessage( {
                type: `ALERT_RESULT`,
                alert_id: alert.id,
                result: { ...result, checked_at: Date.now() },
            } )

        }
    }

} )
