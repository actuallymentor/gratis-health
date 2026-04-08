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
const DB_VERSION = 2

const open_db = () => new Promise( ( resolve, reject ) => {
    const request = indexedDB.open( DB_NAME, DB_VERSION )
    request.onerror = () => reject( request.error )
    request.onsuccess = () => resolve( request.result )
    request.onupgradeneeded = ( event ) => {
        const db = event.target.result
        const old_version = event.oldVersion

        // v1: metric data + alerts
        if( old_version < 1 ) {
            const store = db.createObjectStore( `metric_data`, { keyPath: `id` } )
            store.createIndex( `by_provider_metric`, [ `provider_id`, `metric_id` ] )
            store.createIndex( `by_timestamp`, `timestamp` )
            store.createIndex( `by_provider_metric_time`, [ `provider_id`, `metric_id`, `timestamp` ] )
            db.createObjectStore( `alerts`, { keyPath: `id` } )
        }

        // v2: evaluations + settings sync
        if( old_version < 2 ) {
            db.createObjectStore( `evaluations`, { keyPath: `alert_id` } )
            db.createObjectStore( `settings_sync`, { keyPath: `key` } )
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


const load_evaluations_sw = async () => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `evaluations`, `readonly` )
        const request = tx.objectStore( `evaluations` ).getAll()
        request.onsuccess = () => resolve( request.result )
        request.onerror = () => reject( request.error )
    } )
}

const save_evaluation_sw = async ( alert_id, result ) => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `evaluations`, `readwrite` )
        const request = tx.objectStore( `evaluations` ).put( { alert_id, ...result } )
        request.onsuccess = () => resolve()
        request.onerror = () => reject( request.error )
    } )
}

const load_setting_sw = async ( key ) => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `settings_sync`, `readonly` )
        const request = tx.objectStore( `settings_sync` ).get( key )
        request.onsuccess = () => resolve( request.result?.value )
        request.onerror = () => reject( request.error )
    } )
}

const save_setting_sw = async ( key, value ) => {
    const db = await open_db()
    return new Promise( ( resolve, reject ) => {
        const tx = db.transaction( `settings_sync`, `readwrite` )
        const request = tx.objectStore( `settings_sync` ).put( { key, value } )
        request.onsuccess = () => resolve()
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

    // Need at least 3 data points for meaningful statistics (must match evaluate.js)
    if( history_values.length < 3 || current_value == null ) {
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
        const today_start_ts = today_start.getTime()

        // Load existing evaluations for deduplication
        let eval_map = {}
        try {
            const existing_evals = await load_evaluations_sw()
            eval_map = Object.fromEntries( existing_evals.map( e => [ e.alert_id, e ] ) )
        } catch { /* first run — no evaluations yet */ }

        // Check if user has disabled notifications
        let notifications_enabled = true
        try {
            const setting = await load_setting_sw( `notifications_enabled` )
            if( setting === false ) notifications_enabled = false
        } catch { /* default to enabled */ }

        let any_checked = false

        for( const alert of enabled ) {

            // Parse check_time and see if it's due
            const [ hours, minutes ] = alert.check_time.split( `:` ).map( Number )
            const check_time = new Date( now )
            check_time.setHours( hours, minutes, 0, 0 )

            if( now < check_time ) continue

            // Skip if already evaluated today (prevents duplicate notifications)
            const existing = eval_map[ alert.id ]
            if( existing?.checked_at > today_start_ts ) continue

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
            const checked_at = Date.now()

            // Persist evaluation result to IndexedDB
            try {
                await save_evaluation_sw( alert.id, { ...result, checked_at } )
            } catch { /* non-critical */ }

            any_checked = true

            // Fire notification if alert triggered and notifications are enabled
            if( result.status === `red` && notifications_enabled ) {
                const direction = current_value > result.mean ? `above` : `below`
                const label = alert.metric_label || alert.metric_id
                const unit = alert.unit || ``

                self.registration.showNotification( `${ label } Alert`, {
                    body: `Your ${ label } is ${ current_value }${ unit }, which is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } your ${ alert.lookback_days }-day mean of ${ result.mean.toFixed( 1 ) }${ unit }.`,
                    icon: `/assets/logo192.png`,
                    tag: `alert-${ alert.id }`,
                } )
            }

        }

        // Update last background check timestamp
        if( any_checked ) {
            try {
                await save_setting_sw( `last_background_check`, Date.now() )
            } catch { /* non-critical */ }

            // Notify active clients so the foreground app can refresh its state
            const clients = await self.clients.matchAll( { type: `window` } )
            for( const client of clients ) {
                client.postMessage( { type: `EVALUATIONS_UPDATED` } )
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

/**
 * Compute the minimum sync interval based on alert check times.
 * Returns the smallest gap between any two check_times, clamped to [5min, 1h].
 * Falls back to 1 hour if fewer than 2 distinct check times exist.
 */
const compute_min_interval = ( alerts ) => {

    const ONE_HOUR = 60 * 60 * 1000
    const FIVE_MIN = 5 * 60 * 1000

    const enabled = alerts.filter( a => a.enabled )
    if( !enabled.length ) return ONE_HOUR

    // Parse check times to minutes-since-midnight, deduplicate
    const times = [ ...new Set( enabled.map( a => {
        const [ h, m ] = a.check_time.split( `:` ).map( Number )
        return h * 60 + m
    } ) ) ].sort( ( a, b ) => a - b )

    if( times.length < 2 ) return ONE_HOUR

    // Find smallest gap between consecutive check times (circular — wraps around midnight)
    let min_gap = 1440 - times[ times.length - 1 ] + times[ 0 ] // wrap-around gap
    for( let i = 1; i < times.length; i++ ) {
        min_gap = Math.min( min_gap, times[ i ] - times[ i - 1 ] )
    }

    // Convert minutes to ms, clamp between 5 min and 1 hour
    return Math.max( FIVE_MIN, Math.min( min_gap * 60 * 1000, ONE_HOUR ) )

}

/**
 * Register (or re-register) Periodic Background Sync with a dynamic minInterval,
 * falling back to setInterval when the API is unavailable.
 */
const register_periodic_sync = async () => {

    if( `periodicSync` in self.registration ) {
        try {
            const alerts = await load_alerts()
            const min_interval = compute_min_interval( alerts )

            await self.registration.periodicSync.register( `check-health-alerts`, {
                minInterval: min_interval,
            } )
            console.log( `[SW] Periodic Background Sync registered (minInterval: ${ min_interval }ms)` )
            return true
        } catch ( err ) {
            console.warn( `[SW] Periodic Background Sync not available:`, err.message )
        }
    }

    return false

}

// On activation, register sync or fall back to setInterval
self.addEventListener( `activate`, ( event ) => {

    event.waitUntil( ( async () => {

        // Claim all open clients immediately
        await self.clients.claim()

        const synced = await register_periodic_sync()

        if( !synced ) {
            // Fallback: use setInterval inside the SW
            console.log( `[SW] Using setInterval fallback for alert checks` )
            start_fallback_timer()
        }

    } )() )

} )


// ==============================
// Message handler — allows main thread to trigger checks
// ==============================

self.addEventListener( `message`, ( event ) => {
    if( event.data?.type === `CHECK_ALERTS` ) {
        check_alerts_background()
    }

    // Re-register periodic sync when alerts are updated (new interval may be needed)
    if( event.data?.type === `ALERTS_UPDATED` ) {
        register_periodic_sync()
    }
} )


// Standard SW lifecycle
self.addEventListener( `install`, () => {
    self.skipWaiting()
} )
