import { openDB } from 'idb'
import { log } from 'mentie'

const DB_NAME = `gratis_health_db`
const DB_VERSION = 2

// Cached database handle
let db_instance = null

/**
 * Open (or upgrade) the IndexedDB database
 * @returns {Promise<import('idb').IDBPDatabase>} The database handle
 */
export const open_db = async () => {

    if( db_instance ) return db_instance

    db_instance = await openDB( DB_NAME, DB_VERSION, {
        upgrade( db, oldVersion ) {

            // v1: metric data + alerts stores
            if( oldVersion < 1 ) {

                const metric_store = db.createObjectStore( `metric_data`, { keyPath: `id` } )
                metric_store.createIndex( `by_provider_metric`, [ `provider_id`, `metric_id` ] )
                metric_store.createIndex( `by_timestamp`, `timestamp` )
                metric_store.createIndex( `by_provider_metric_time`, [ `provider_id`, `metric_id`, `timestamp` ] )

                db.createObjectStore( `alerts`, { keyPath: `id` } )

            }

            // v2: evaluations + settings sync for service worker communication
            if( oldVersion < 2 ) {

                db.createObjectStore( `evaluations`, { keyPath: `alert_id` } )
                db.createObjectStore( `settings_sync`, { keyPath: `key` } )

            }

        },
    } )

    log.info( `IndexedDB "${ DB_NAME }" opened successfully` )
    return db_instance

}

/**
 * Store an array of metric data points (upsert)
 * @param {Array<{ provider_id: string, metric_id: string, timestamp: number, value: number }>} points
 */
export const store_metric_points = async ( points ) => {

    const db = await open_db()
    const tx = db.transaction( `metric_data`, `readwrite` )

    // Each point gets a compound string key for reliable cross-browser behavior
    const promises = points.map( point => {
        const record = {
            ...point,
            id: `${ point.provider_id }:${ point.metric_id }:${ point.timestamp }`,
        }
        return tx.store.put( record )
    } )

    await Promise.all( [ ...promises, tx.done ] )
    log.debug( `Stored ${ points.length } metric data points` )

}

/**
 * Query metric data within a time range
 * @param {Object} params
 * @param {string} params.provider_id
 * @param {string} params.metric_id
 * @param {number} params.start_timestamp - Start of range (inclusive)
 * @param {number} params.end_timestamp - End of range (inclusive)
 * @returns {Promise<Array<{ provider_id: string, metric_id: string, timestamp: number, value: number }>>}
 */
export const query_metric_range = async ( { provider_id, metric_id, start_timestamp, end_timestamp } ) => {

    const db = await open_db()
    const index = db.transaction( `metric_data`, `readonly` ).store.index( `by_provider_metric_time` )

    const lower = [ provider_id, metric_id, start_timestamp ]
    const upper = [ provider_id, metric_id, end_timestamp ]
    const range = IDBKeyRange.bound( lower, upper )

    const results = await index.getAll( range )
    return results.sort( ( a, b ) => a.timestamp - b.timestamp )

}

/**
 * Get the most recent data point for a specific metric
 * @param {Object} params
 * @param {string} params.provider_id
 * @param {string} params.metric_id
 * @returns {Promise<Object|null>} The latest data point, or null
 */
export const get_latest_metric_point = async ( { provider_id, metric_id } ) => {

    const db = await open_db()
    const index = db.transaction( `metric_data`, `readonly` ).store.index( `by_provider_metric` )

    // Get all points for this metric, then take the latest
    const all_points = await index.getAll( [ provider_id, metric_id ] )
    if( !all_points.length ) return null

    return all_points.sort( ( a, b ) => b.timestamp - a.timestamp )[ 0 ]

}

/**
 * Delete metric data older than a given number of days
 * @param {number} max_age_days - Maximum age in days
 */
export const prune_old_data = async ( max_age_days = 120 ) => {

    const db = await open_db()
    const cutoff = Date.now() -  max_age_days * 24 * 60 * 60 * 1000 
    const tx = db.transaction( `metric_data`, `readwrite` )
    const index = tx.store.index( `by_timestamp` )
    const range = IDBKeyRange.upperBound( cutoff )

    let cursor = await index.openCursor( range )
    let pruned = 0

    while( cursor ) {
        await cursor.delete()
        pruned++
        cursor = await cursor.continue()
    }

    await tx.done
    if( pruned > 0 ) log.info( `Pruned ${ pruned } old metric data points` )

}

/**
 * Save alerts to IndexedDB for service worker access
 * @param {Array<Object>} alerts - Array of alert definitions
 */
export const save_alerts_to_idb = async ( alerts ) => {

    const db = await open_db()
    const tx = db.transaction( `alerts`, `readwrite` )

    // Clear existing and replace with current set
    await tx.store.clear()
    const promises = alerts.map( alert => tx.store.put( alert ) )
    await Promise.all( [ ...promises, tx.done ] )

}

/**
 * Load alerts from IndexedDB (used by service worker)
 * @returns {Promise<Array<Object>>} Array of alert definitions
 */
export const load_alerts_from_idb = async () => {

    const db = await open_db()
    return db.getAll( `alerts` )

}

/**
 * Save an evaluation result to IndexedDB (for service worker communication)
 * @param {string} alert_id
 * @param {Object} result - Evaluation result (status, z_score, mean, std_dev, current_value, checked_at)
 */
export const save_evaluation_to_idb = async ( alert_id, result ) => {

    const db = await open_db()
    await db.put( `evaluations`, { alert_id, ...result } )

}

/**
 * Load all evaluation results from IndexedDB
 * @returns {Promise<Array<Object>>} Array of evaluation records
 */
export const load_evaluations_from_idb = async () => {

    const db = await open_db()
    return db.getAll( `evaluations` )

}

/**
 * Save a setting to IndexedDB for service worker access
 * @param {string} key - Setting key
 * @param {*} value - Setting value
 */
export const save_setting_to_idb = async ( key, value ) => {

    const db = await open_db()
    await db.put( `settings_sync`, { key, value } )

}

/**
 * Load a setting from IndexedDB
 * @param {string} key - Setting key
 * @returns {Promise<*>} The setting value, or undefined if not found
 */
export const load_setting_from_idb = async ( key ) => {

    const db = await open_db()
    const record = await db.get( `settings_sync`, key )
    return record?.value

}
