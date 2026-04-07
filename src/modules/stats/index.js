/**
 * Compute the mean of an array of numbers
 * @param {number[]} values
 * @returns {number} The arithmetic mean, or 0 for empty arrays
 */
export const compute_mean = ( values ) => {

    if( !values.length ) return 0
    return values.reduce( ( sum, v ) => sum + v, 0 ) / values.length

}

/**
 * Compute the population standard deviation of an array of numbers
 * @param {number[]} values
 * @returns {number} The standard deviation, or 0 for arrays with fewer than 2 elements
 */
export const compute_std_dev = ( values ) => {

    if( values.length < 2 ) return 0

    const mean = compute_mean( values )
    const squared_diffs = values.map( v => ( v - mean ) ** 2 )
    const variance = squared_diffs.reduce( ( sum, d ) => sum + d, 0 ) / values.length

    return Math.sqrt( variance )

}

/**
 * Compute the z-score of a value relative to a dataset
 * @param {number} value - The current value to evaluate
 * @param {number[]} history - Historical values to compute stats from
 * @returns {{ z_score: number, mean: number, std_dev: number }}
 */
export const compute_z_score = ( value, history ) => {

    const mean = compute_mean( history )
    const std_dev = compute_std_dev( history )

    // If all values are identical, there is no deviation
    const z_score = std_dev === 0 ? 0 : Math.abs( value - mean ) / std_dev

    return { z_score, mean, std_dev }

}
