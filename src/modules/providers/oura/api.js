import { log } from 'mentie'

const BASE_URL = `https://api.ouraring.com`

/**
 * Make an authenticated GET request to the Oura API with pagination support
 * @param {Object} params
 * @param {string} params.endpoint - API endpoint path (e.g. '/v2/usercollection/heartrate')
 * @param {Object} [params.query] - Query parameters
 * @param {string} params.access_token - OAuth access token
 * @returns {Promise<Object[]>} Collected data array from all pages
 */
export const oura_fetch = async ( { endpoint, query = {}, access_token } ) => {

    let all_data = []
    let next_token = null

    do {

        // Build URL with query params
        const params = new URLSearchParams( query )
        if( next_token ) params.set( `next_token`, next_token )

        const url = `${ BASE_URL }${ endpoint }?${ params.toString() }`

        log.debug( `Oura API request: ${ endpoint }` )

        const response = await fetch( url, {
            headers: { Authorization: `Bearer ${ access_token }` },
        } )

        // Handle specific error codes
        if( response.status === 401 ) throw new Error( `Oura token expired or invalid` )
        if( response.status === 429 ) throw new Error( `Oura rate limit exceeded` )
        if( !response.ok ) throw new Error( `Oura API error: ${ response.status } ${ response.statusText }` )

        const body = await response.json()
        const page_data = body.data || []
        all_data = [ ...all_data, ...page_data ]
        next_token = body.next_token || null

    } while( next_token )

    log.debug( `Oura API returned ${ all_data.length } records from ${ endpoint }` )
    return all_data

}

/**
 * Fetch heart rate data from Oura
 * @param {Object} params
 * @param {string} params.start_date - ISO date string (YYYY-MM-DD)
 * @param {string} params.end_date - ISO date string (YYYY-MM-DD)
 * @param {string} params.access_token
 * @returns {Promise<Array<{ timestamp: number, value: number }>>}
 */
export const fetch_heart_rate = async ( { start_date, end_date, access_token } ) => {

    // Heart rate endpoint uses datetime, not date
    const data = await oura_fetch( {
        endpoint: `/v2/usercollection/heartrate`,
        query: {
            start_datetime: `${ start_date }T00:00:00`,
            end_datetime: `${ end_date }T23:59:59`,
        },
        access_token,
    } )

    return data.map( d => ( {
        timestamp: new Date( d.timestamp ).getTime(),
        value: d.bpm,
    } ) )

}

/**
 * Fetch daily sleep data from Oura (sleep score + resting HR)
 * @param {Object} params
 * @param {string} params.start_date
 * @param {string} params.end_date
 * @param {string} params.access_token
 * @returns {Promise<Object>} { sleep_scores, resting_hrs }
 */
export const fetch_daily_sleep = async ( { start_date, end_date, access_token } ) => {

    const data = await oura_fetch( {
        endpoint: `/v2/usercollection/daily_sleep`,
        query: { start_date, end_date },
        access_token,
    } )

    return {
        sleep_scores: data
            .filter( d => d.score != null )
            .map( d => ( {
                timestamp: new Date( d.day ).getTime(),
                value: d.score,
            } ) ),
        resting_hrs: data
            .filter( d => d.contributors?.resting_heart_rate != null )
            .map( d => ( {
                timestamp: new Date( d.day ).getTime(),
                value: d.contributors.resting_heart_rate,
            } ) ),
    }

}

/**
 * Fetch sleep periods for HRV data
 * @param {Object} params
 * @param {string} params.start_date
 * @param {string} params.end_date
 * @param {string} params.access_token
 * @returns {Promise<Array<{ timestamp: number, value: number }>>}
 */
export const fetch_sleep_periods = async ( { start_date, end_date, access_token } ) => {

    const data = await oura_fetch( {
        endpoint: `/v2/usercollection/sleep`,
        query: { start_date, end_date },
        access_token,
    } )

    // Use average_hrv from each sleep period
    return data
        .filter( d => d.average_hrv != null )
        .map( d => ( {
            timestamp: new Date( d.day || d.bedtime_start ).getTime(),
            value: d.average_hrv,
        } ) )

}

/**
 * Fetch daily readiness data (readiness score + temp deviation)
 * @param {Object} params
 * @param {string} params.start_date
 * @param {string} params.end_date
 * @param {string} params.access_token
 * @returns {Promise<Object>} { readiness_scores, temp_deviations }
 */
export const fetch_daily_readiness = async ( { start_date, end_date, access_token } ) => {

    const data = await oura_fetch( {
        endpoint: `/v2/usercollection/daily_readiness`,
        query: { start_date, end_date },
        access_token,
    } )

    return {
        readiness_scores: data
            .filter( d => d.score != null )
            .map( d => ( {
                timestamp: new Date( d.day ).getTime(),
                value: d.score,
            } ) ),
        temp_deviations: data
            .filter( d => d.temperature_deviation != null )
            .map( d => ( {
                timestamp: new Date( d.day ).getTime(),
                value: d.temperature_deviation,
            } ) ),
    }

}

/**
 * Fetch daily SpO2 data
 * @param {Object} params
 * @param {string} params.start_date
 * @param {string} params.end_date
 * @param {string} params.access_token
 * @returns {Promise<Array<{ timestamp: number, value: number }>>}
 */
export const fetch_daily_spo2 = async ( { start_date, end_date, access_token } ) => {

    const data = await oura_fetch( {
        endpoint: `/v2/usercollection/daily_spo2`,
        query: { start_date, end_date },
        access_token,
    } )

    return data
        .filter( d => d.spo2_percentage?.average != null )
        .map( d => ( {
            timestamp: new Date( d.day ).getTime(),
            value: d.spo2_percentage.average,
        } ) )

}
