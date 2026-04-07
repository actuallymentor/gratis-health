/**
 * Parse a HH:mm string into a Date object for today
 * @param {string} hh_mm - Time in "HH:mm" format
 * @returns {Date} Date object for today at the specified time
 */
export const format_check_time = ( hh_mm ) => {

    const [ hours, minutes ] = hh_mm.split( `:` ).map( Number )
    const today = new Date()
    today.setHours( hours, minutes, 0, 0 )
    return today

}

/**
 * Filter alerts that are due for evaluation right now
 * An alert is "due" if its check_time has passed today and it hasn't been evaluated today yet
 * @param {Object[]} alerts - Array of alert definitions
 * @param {Object} evaluations - Map of alert_id -> last evaluation result
 * @param {Date} [now] - Current time (defaults to new Date())
 * @returns {Object[]} Alerts that should be checked now
 */
export const get_due_alerts = ( alerts, evaluations = {}, now = new Date() ) => {

    const today_start = new Date( now )
    today_start.setHours( 0, 0, 0, 0 )

    return alerts.filter( alert => {

        // Skip disabled alerts
        if( !alert.enabled ) return false

        // Check if the alert's check_time has passed today
        const check_time = format_check_time( alert.check_time )
        if( now < check_time ) return false

        // Check if it was already evaluated today
        const evaluation = evaluations[ alert.id ]
        if( evaluation?.checked_at && evaluation.checked_at > today_start.getTime() ) return false

        return true

    } )

}
