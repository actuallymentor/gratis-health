import { log } from 'mentie'
import {
    fetch_heart_rate,
    fetch_daily_sleep,
    fetch_sleep_periods,
    fetch_daily_readiness,
    fetch_daily_spo2,
} from './api.js'

/**
 * Fetch a specific metric from Oura and return normalized data points
 * @param {Object} params
 * @param {string} params.metric_id - Which metric to fetch
 * @param {string} params.start_date - ISO date string (YYYY-MM-DD)
 * @param {string} params.end_date - ISO date string (YYYY-MM-DD)
 * @param {string} params.access_token - OAuth token
 * @returns {Promise<Array<{ provider_id: string, metric_id: string, timestamp: number, value: number }>>}
 */
export const fetch_metric = async ( { metric_id, start_date, end_date, access_token } ) => {

    log.info( `Fetching Oura metric "${ metric_id }" from ${ start_date } to ${ end_date }` )

    let raw_points = []

    switch ( metric_id ) {

    case `heart_rate`: {
        raw_points = await fetch_heart_rate( { start_date, end_date, access_token } )
        break
    }

    case `hrv`: {
        raw_points = await fetch_sleep_periods( { start_date, end_date, access_token } )
        break
    }

    case `sleep_score`: {
        const { sleep_scores } = await fetch_daily_sleep( { start_date, end_date, access_token } )
        raw_points = sleep_scores
        break
    }

    case `resting_hr`: {
        const { resting_hrs } = await fetch_daily_sleep( { start_date, end_date, access_token } )
        raw_points = resting_hrs
        break
    }

    case `readiness`: {
        const { readiness_scores } = await fetch_daily_readiness( { start_date, end_date, access_token } )
        raw_points = readiness_scores
        break
    }

    case `body_temp_dev`: {
        const { temp_deviations } = await fetch_daily_readiness( { start_date, end_date, access_token } )
        raw_points = temp_deviations
        break
    }

    case `spo2`: {
        raw_points = await fetch_daily_spo2( { start_date, end_date, access_token } )
        break
    }

    default:
        log.warn( `Unknown Oura metric: ${ metric_id }` )
        return []

    }

    // Normalize all points to include provider_id and metric_id
    return raw_points.map( ( { timestamp, value } ) => ( {
        provider_id: `oura`,
        metric_id,
        timestamp,
        value,
    } ) )

}
