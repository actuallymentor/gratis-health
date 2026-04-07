import { precacheAndRoute } from 'workbox-precaching'

/**
 * Custom Service Worker for Gratis Health Monitor
 *
 * Handles:
 * - Workbox precaching of app shell
 * - Periodic Background Sync for alert checks (primary)
 * - setInterval fallback for alert checks when Background Sync unavailable
 */

// Workbox precache manifest (injected by vite-plugin-pwa at build time)
precacheAndRoute( self.__WB_MANIFEST )


// ==============================
// IndexedDB helpers (no idb library in SW context — use raw API)
// ==============================

const DB_NAME = `gratis_health_db`
const DB_VERSION = 1

const open_db = () => new Promise( ( resolve, reject ) => {
    const request = indexedDB.open( DB_NAME, DB_VERSION )
    request.onerror = () => reject( request.error )
    request.onsuccess = () => resolve( request.result )
    request.onupgradeneeded = ( event ) => {
        const db = event.target.result
        if( !db.objectStoreNames.contains( `metric_data` ) ) {
            const store = db.createObjectStore( `metric_data`, { keyPath: `id` } )
            store.createIndex( `by_provider_metric`, [ `provider_id`, `metric_id` ] )
            store.createIndex( `by_timestamp`, `timestamp` )
            store.createIndex( `by_provider_metric_time`, [ `provider_id`, `metric_id`, `timestamp` ] )
        }
        if( !db.objectStoreNames.contains( `alerts` ) ) {
            db.createObjectStore( `alerts`, { keyPath: `id` } )
        }
    }
} )

const load_alerts = async () => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `alerts`, `readonly` )
        const request = tx.objectStore( `alerts` ).getAll()
        request.onsuccess = () => resolve( request.result )
        request.onerror = () => reject( request.error )
    } )
}

const query_metric_range = async ( provider_id, metric_id, start_ts, end_ts ) => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `metric_data`, `readonly` )
        const index = tx.objectStore( `metric_data` ).index( `by_provider_metric_time` )
        const range = IDBKeyRange.bound(
            [ provider_id, metric_id, start_ts ],
            [ provider_id, metric_id, end_ts ]
        )
        const request = index.getAll( range )
        request.onsuccess = () => resolve( request.result.sort( ( a, b ) => a.timestamp - b.timestamp ) )
        request.onerror = () => reject( request.error )
    } )
}


// ==============================
// Stats (duplicated here since SW can't import ES modules from app)
// ==============================

const compute_mean = ( values ) => {
    if( !values.length ) return 0
    return values.reduce( ( sum, v ) => sum + v, 0 ) / values.length
}

const compute_std_dev = ( values ) => {
    if( values.length < 2 ) return 0
    const mean = compute_mean( values )
    const variance = values.reduce( ( sum, v ) => sum + ( v - mean ) ** 2, 0 ) / values.length
    return Math.sqrt( variance )
}


// ==============================
// Alert evaluation in SW context
// ==============================

const evaluate_alert_sw = ( threshold_sigma, history_values, current_value ) => {

    if( !history_values.length || current_value == null ) {
        return { status: `grey`, z_score: 0, mean: 0, std_dev: 0, current_value }
    }

    const mean = compute_mean( history_values )
    const std_dev = compute_std_dev( history_values )
    const z_score = std_dev === 0 ? 0 : Math.abs( current_value - mean ) / std_dev

    let status = `green`
    if( z_score >= threshold_sigma ) status = `red`
    else if( z_score >= 1.0 ) status = `orange`

    return { status, z_score, mean, std_dev, current_value }
}


// ==============================
// Background alert checking
// ==============================

const check_alerts_background = async () => {

    try {

        const alerts = await load_alerts()
        const enabled = alerts.filter( a => a.enabled )
        if( !enabled.length ) return

        const now = new Date()
        const today_start = new Date( now )
        today_start.setHours( 0, 0, 0, 0 )

        for( const alert of enabled ) {

            // Parse check_time and see if it's due
            const [ hours, minutes ] = alert.check_time.split( `:` ).map( Number )
            const check_time = new Date( now )
            check_time.setHours( hours, minutes, 0, 0 )

            if( now < check_time ) continue

            // Query historical data from IndexedDB
            const end_ts = now.getTime()
            const start_ts = end_ts - alert.lookback_days * 24 * 60 * 60 * 1000

            const history = await query_metric_range(
                alert.provider_id, alert.metric_id, start_ts, end_ts
            )

            if( !history.length ) continue

            const values = history.map( p => p.value )
            const current_value = values[ values.length - 1 ]
            const result = evaluate_alert_sw( alert.threshold_sigma, values, current_value )

            // Fire notification if alert triggered
            if( result.status === `red` ) {
                const direction = current_value > result.mean ? `above` : `below`
                self.registration.showNotification( `Health Alert`, {
                    body: `${ alert.metric_id } is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } its ${ alert.lookback_days }-day mean.`,
                    icon: `/assets/logo192.png`,
                    tag: `alert-${ alert.id }`,
                } )
            }

        }

    } catch ( error ) {
        // Silently fail — SW errors are non-critical
        console.warn( `[SW] Background alert check failed:`, error.message )
    }

}


// ==============================
// Periodic Background Sync registration
// ==============================

self.addEventListener( `periodicsync`, ( event ) => {
    if( event.tag === `check-health-alerts` ) {
        event.waitUntil( check_alerts_background() )
    }
} )


// ==============================
// setInterval fallback — wakes every 60s when Periodic Sync unavailable
// ==============================

let fallback_interval = null

const start_fallback_timer = () => {
    if( fallback_interval ) return
    fallback_interval = setInterval( () => {
        check_alerts_background()
    }, 60_000 )
}

// On activation, check if Periodic Background Sync is supported
self.addEventListener( `activate`, ( event ) => {

    event.waitUntil( ( async () => {

        // Claim all open clients immediately
        await self.clients.claim()

        // Try to register Periodic Background Sync
        if( `periodicSync` in self.registration ) {
            try {
                await self.registration.periodicSync.register( `check-health-alerts`, {
                    minInterval: 60 * 60 * 1000, // 1 hour minimum
                } )
                console.log( `[SW] Periodic Background Sync registered` )
                return
            } catch ( err ) {
                console.warn( `[SW] Periodic Background Sync not available:`, err.message )
            }
        }

        // Fallback: use setInterval inside the SW
        console.log( `[SW] Using setInterval fallback for alert checks` )
        start_fallback_timer()

    } )() )

} )


// ==============================
// Message handler — allows main thread to trigger checks
// ==============================

self.addEventListener( `message`, ( event ) => {
    if( event.data?.type === `CHECK_ALERTS` ) {
        check_alerts_background()
    }
} )


// Standard SW lifecycle
self.addEventListener( `install`, () => {
    self.skipWaiting()
} )
