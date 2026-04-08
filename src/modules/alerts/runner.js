import { log } from 'mentie'
import { get_provider } from '../providers/registry.js'
import { get_local } from '../storage/local_storage.js'
import { query_metric_range, store_metric_points, get_latest_metric_point } from '../storage/indexed_db.js'
import { evaluate_alert } from './evaluate.js'
import { send_notification } from '../notifications/index.js'
import { use_settings_store } from '../../stores/settings_store.js'

/**
 * Format a date as YYYY-MM-DD
 * @param {Date} date
 * @returns {string}
 */
const to_date_string = ( date ) => date.toISOString().split( `T` )[ 0 ]

const GREY_RESULT = { status: `grey`, z_score: 0, mean: 0, std_dev: 0, current_value: null }

/**
 * Fetch and prepare alert data from the provider API / IndexedDB cache.
 * Returns history_values and current_value ready for evaluation, or null on failure.
 * @param {Object} alert - Alert definition
 * @returns {Promise<{ history_values: number[], current_value: number|null } | null>}
 */
export const fetch_alert_data = async ( alert ) => {

    const { provider_id, metric_id, lookback_days } = alert

    log.info( `Fetching alert data for ${ provider_id }/${ metric_id }` )

    const provider = get_provider( provider_id )
    if( !provider ) {
        log.error( `Provider "${ provider_id }" not found` )
        return null
    }

    const providers_data = get_local( `providers` ) || {}
    const token_data = providers_data[ provider_id ]
    if( !token_data?.access_token ) {
        log.warn( `No access token for provider "${ provider_id }"` )
        return null
    }

    // Validate token before fetching data
    if( provider.validate_token ) {
        try {
            const { valid } = await provider.validate_token( token_data.access_token )
            if( !valid ) {
                log.warn( `Token for "${ provider_id }" is no longer valid` )
                return null
            }
        } catch ( err ) {
            log.warn( `Token validation error for "${ provider_id }":`, err.message )
        }
    }

    const end_date = new Date()
    const start_date = new Date()
    start_date.setDate( start_date.getDate() - lookback_days )

    // Check if we need to fetch fresh data from the API
    const latest_point = await get_latest_metric_point( { provider_id, metric_id } )
    const today_start = new Date()
    today_start.setHours( 0, 0, 0, 0 )

    if( !latest_point || latest_point.timestamp < today_start.getTime() ) {

        const fetch_start = latest_point
            ? to_date_string( new Date( latest_point.timestamp + 86_400_000 ) )
            : to_date_string( start_date )

        const fresh_data = await provider.fetch_metric( {
            metric_id,
            start_date: fetch_start,
            end_date: to_date_string( end_date ),
            access_token: token_data.access_token,
        } )

        if( fresh_data.length ) await store_metric_points( fresh_data )
    }

    // Query the full lookback window from IndexedDB
    const history = await query_metric_range( {
        provider_id,
        metric_id,
        start_timestamp: start_date.getTime(),
        end_timestamp: end_date.getTime(),
    } )

    const history_values = history.map( p => p.value )
    const current_value = history.length ? history[ history.length - 1 ].value : null

    return { history_values, current_value }

}

/**
 * Run evaluation for a single alert: fetch data if needed, compute stats, classify, notify
 * @param {Object} alert - Alert definition
 * @returns {Promise<Object>} Evaluation result with status, z_score, mean, std_dev, current_value, checked_at
 */
export const run_alert_check = async ( alert ) => {

    try {

        const data = await fetch_alert_data( alert )
        if( !data ) return { ...GREY_RESULT, checked_at: Date.now() }

        const { history_values, current_value } = data

        // Evaluate the alert
        const result = evaluate_alert( { threshold_sigma: alert.threshold_sigma }, history_values, current_value )

        // Fire notification if alert triggered and notifications are enabled
        const { notifications_enabled } = use_settings_store.getState()

        if( result.status === `red` && notifications_enabled ) {

            const provider = get_provider( alert.provider_id )
            const metric_def = provider?.metrics.find( m => m.id === alert.metric_id )
            const metric_label = metric_def?.label || alert.metric_id
            const unit = metric_def?.unit || ``
            const direction = current_value > result.mean ? `above` : `below`

            send_notification( {
                title: `${ metric_label } Alert`,
                body: `Your ${ metric_label } is ${ current_value }${ unit }, which is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } your ${ alert.lookback_days }-day mean of ${ result.mean.toFixed( 1 ) }${ unit }.`,
                icon: `/assets/logo192.png`,
            } )

        }

        return { ...result, checked_at: Date.now() }

    } catch ( error ) {
        log.error( `Alert check failed for ${ alert.provider_id }/${ alert.metric_id }:`, error.message )
        return { ...GREY_RESULT, checked_at: Date.now() }
    }

}
