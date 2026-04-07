import { useMemo } from 'react'

const CHART_WIDTH = 200
const CHART_HEIGHT = 60
const PADDING = 4

/**
 * Pure SVG sparkline with mean line and sigma bands
 * @param {Object} props
 * @param {number[]} props.data_points - Array of values to plot
 * @param {number} [props.mean] - Mean value for reference line
 * @param {number} [props.std_dev] - Standard deviation for band width
 * @param {number} [props.threshold_sigma] - Sigma multiplier for bands
 * @param {string} [props.color] - Line color (defaults to accent)
 */
export default function Sparkline( { data_points = [], mean, std_dev, threshold_sigma = 2, color } ) {

    const chart = useMemo( () => {

        if( !data_points.length ) return null

        const min_val = Math.min( ...data_points )
        const max_val = Math.max( ...data_points )
        const range = max_val - min_val || 1

        // Scale a value to SVG y coordinate (inverted — higher values at top)
        const scale_y = ( v ) => PADDING + ( CHART_HEIGHT - 2 * PADDING ) * ( 1 - ( v - min_val ) / range )
        const scale_x = ( i ) => PADDING + ( CHART_WIDTH - 2 * PADDING ) * ( i / Math.max( data_points.length - 1, 1 ) )

        // Build the polyline points string
        const points = data_points.map( ( v, i ) => `${ scale_x( i ) },${ scale_y( v ) }` ).join( ` ` )

        // Mean line y position
        const mean_y = mean != null ? scale_y( mean ) : null

        // Sigma band boundaries
        const upper_band = mean != null && std_dev != null ? scale_y( mean + threshold_sigma * std_dev ) : null
        const lower_band = mean != null && std_dev != null ? scale_y( mean - threshold_sigma * std_dev ) : null

        return { points, mean_y, upper_band, lower_band }

    }, [ data_points, mean, std_dev, threshold_sigma ] )

    if( !chart ) return null

    const line_color = color || `var(--color-accent)`

    return <svg
        viewBox={ `0 0 ${ CHART_WIDTH } ${ CHART_HEIGHT }` }
        width="100%"
        height={ CHART_HEIGHT }
        preserveAspectRatio="none"
        style={ { display: `block` } }
    >

        { /* Sigma band */ }
        { chart.upper_band != null && chart.lower_band != null && <rect
            x={ PADDING }
            y={ Math.min( chart.upper_band, chart.lower_band ) }
            width={ CHART_WIDTH - 2 * PADDING }
            height={ Math.abs( chart.lower_band - chart.upper_band ) }
            fill={ line_color }
            opacity={ 0.08 }
        /> }

        { /* Mean reference line */ }
        { chart.mean_y != null && <line
            x1={ PADDING }
            y1={ chart.mean_y }
            x2={ CHART_WIDTH - PADDING }
            y2={ chart.mean_y }
            stroke={ line_color }
            strokeWidth={ 1 }
            strokeDasharray="4 3"
            opacity={ 0.4 }
        /> }

        { /* Data line */ }
        <polyline
            points={ chart.points }
            fill="none"
            stroke={ line_color }
            strokeWidth={ 1.5 }
            strokeLinejoin="round"
            strokeLinecap="round"
        />

    </svg>

}
