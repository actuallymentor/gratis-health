import { compute_z_score } from '../stats/index.js'

/**
 * Evaluate a single alert against historical data and a current value
 * @param {Object} alert - The alert definition
 * @param {number} alert.threshold_sigma - Sigma threshold for triggering
 * @param {number[]} history_values - Historical metric values for the lookback window
 * @param {number} current_value - The most recent metric value
 * @returns {{ status: string, z_score: number, mean: number, std_dev: number, current_value: number }}
 */
export const evaluate_alert = ( alert, history_values, current_value ) => {

    // Not enough data to evaluate — need at least 3 data points for meaningful statistics
    if( history_values.length < 3 || current_value == null ) {
        return {
            status: `grey`,
            z_score: 0,
            mean: 0,
            std_dev: 0,
            current_value,
        }
    }

    const { z_score, mean, std_dev } = compute_z_score( current_value, history_values )

    // Classify the status based on z-score thresholds
    let status = `green`
    if( z_score >= alert.threshold_sigma ) status = `red`
    else if( z_score >= 1.0 ) status = `orange`

    return { status, z_score, mean, std_dev, current_value }

}
