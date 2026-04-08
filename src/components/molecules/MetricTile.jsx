import styled from 'styled-components'
import Tile from '../atoms/Tile.jsx'
import Badge from '../atoms/Badge.jsx'
import Sparkline from '../atoms/Sparkline.jsx'

const Header = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
`

const MetricName = styled.span`
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
    display: flex;
    align-items: center;
    gap: var(--space-xs);
`

const ProviderIcon = styled.span`
    display: inline-flex;
    width: 18px;
    height: 18px;
    color: var(--color-text-muted);

    svg {
        width: 100%;
        height: 100%;
    }
`

const Value = styled.div`
    font-size: var(--font-size-h2);
    font-family: var(--font-heading);
    font-weight: 600;
    color: var(--color-text);
    display: flex;
    align-items: baseline;
    gap: var(--space-xs);
`

const Unit = styled.span`
    font-size: var(--font-size-body);
    color: var(--color-text-muted);
    font-weight: 400;
`

const Footer = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
`

// Map alert status to the solid status color for sparkline rendering
const STATUS_COLORS = {
    green: `var(--status-green)`,
    orange: `var(--status-orange)`,
    red: `var(--status-red)`,
    grey: `var(--status-grey)`,
}

/**
 * Dashboard tile showing a metric's current value, sparkline, and status
 * @param {Object} props
 * @param {string} props.metric_label - Display name of the metric
 * @param {string} props.provider_name - Display name of the provider
 * @param {string} [props.provider_icon] - Inline SVG string for the provider icon
 * @param {string} props.unit - Unit of measurement
 * @param {number|null} props.current_value - Current value
 * @param {string} props.status - 'green', 'orange', 'red', or 'grey'
 * @param {number} props.z_score - Current z-score
 * @param {number} props.mean - Historical mean
 * @param {number} props.std_dev - Historical standard deviation
 * @param {number} props.threshold_sigma - Alert threshold in sigmas
 * @param {number[]} props.data_points - Historical values for sparkline
 * @param {number|null} props.checked_at - Last check timestamp
 * @param {number|null} props.last_synced - Last data sync timestamp
 */
export default function MetricTile( {
    metric_label,
    provider_name,
    provider_icon,
    unit,
    current_value,
    status = `grey`,
    z_score,
    mean,
    std_dev,
    threshold_sigma,
    data_points = [],
    checked_at,
    last_synced,
} ) {

    const format_time = ( ts ) => {
        if( !ts ) return `Never`
        return new Date( ts ).toLocaleTimeString( [], { hour: `2-digit`, minute: `2-digit` } )
    }

    const format_date = ( ts ) => {
        if( !ts ) return `No data`
        const date = new Date( ts )
        const today = new Date()
        if( date.toDateString() === today.toDateString() ) return `Today`
        const yesterday = new Date()
        yesterday.setDate( yesterday.getDate() - 1 )
        if( date.toDateString() === yesterday.toDateString() ) return `Yesterday`
        return date.toLocaleDateString( [], { month: `short`, day: `numeric` } )
    }

    const display_value = current_value != null
        ? Number.isInteger( current_value ) ? current_value : current_value.toFixed( 1 )
        : `--`

    return <Tile status={ status }>

        { /* Metric name and provider icon */ }
        <Header>
            <MetricName>
                { provider_icon && <ProviderIcon dangerouslySetInnerHTML={ { __html: provider_icon } } /> }
                { metric_label }
            </MetricName>
            <Badge>{ provider_name }</Badge>
        </Header>

        { /* Current value */ }
        <Value>
            { display_value }
            { unit && <Unit>{ unit }</Unit> }
        </Value>

        { /* Sparkline chart — color reflects alert status */ }
        { data_points.length > 1 && <Sparkline
            data_points={ data_points }
            mean={ mean }
            std_dev={ std_dev }
            threshold_sigma={ threshold_sigma }
            color={ STATUS_COLORS[ status ] || STATUS_COLORS.grey }
        /> }

        { /* Footer with z-score, data freshness, and last checked time */ }
        <Footer>
            <span>{ z_score != null ? `z = ${ z_score.toFixed( 1 ) }` : `` }</span>
            <span>Data: { format_date( last_synced ) } · Checked: { format_time( checked_at ) }</span>
        </Footer>

    </Tile>

}
