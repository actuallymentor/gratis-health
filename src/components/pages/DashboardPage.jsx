import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import MetricTile from '../molecules/MetricTile.jsx'
import TokenExpiryBanner from '../molecules/TokenExpiryBanner.jsx'
import EmptyState from '../atoms/EmptyState.jsx'
import Tile from '../atoms/Tile.jsx'
import Button from '../atoms/Button.jsx'
import { use_alert_store } from '../../stores/alert_store.js'
import { use_provider_store } from '../../stores/provider_store.js'
import { use_settings_store } from '../../stores/settings_store.js'
import { get_all_metrics } from '../../modules/providers/registry.js'
import { use_metrics } from '../../hooks/use_metrics.js'

const Grid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: var(--space-l);
`

const LastCheck = styled.p`
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
    margin-bottom: var(--space-m);
`

const ExpiredMessage = styled.p`
    color: var(--status-orange);
    font-weight: 500;
    margin-bottom: var(--space-s);
`

const ExpiredDetail = styled.p`
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
    margin-bottom: var(--space-m);
`

/**
 * Wrapper that fetches metric data for a single alert and renders a MetricTile
 */
function DashboardTile( { alert, evaluation } ) {

    const all_metrics = get_all_metrics()
    const metric_def = all_metrics.find( m => m.id === alert.metric_id && m.provider_id === alert.provider_id )

    // Fetch historical data points for the sparkline
    const { data_points, last_synced } = use_metrics( {
        provider_id: alert.provider_id,
        metric_id: alert.metric_id,
        lookback_days: alert.lookback_days,
    } )

    return <MetricTile
        metric_label={ metric_def?.label || alert.metric_id }
        provider_name={ metric_def?.provider_name || alert.provider_id }
        provider_icon={ metric_def?.provider_icon }
        unit={ metric_def?.unit || `` }
        current_value={ evaluation?.current_value ?? null }
        status={ evaluation?.status || `grey` }
        z_score={ evaluation?.z_score }
        mean={ evaluation?.mean }
        std_dev={ evaluation?.std_dev }
        threshold_sigma={ alert.threshold_sigma }
        data_points={ data_points }
        checked_at={ evaluation?.checked_at }
        last_synced={ last_synced }
    />
}

/**
 * Dashboard page — traffic light grid of metric tiles
 */
export default function DashboardPage() {

    const navigate = useNavigate()
    const alerts = use_alert_store( s => s.alerts )
    const evaluations = use_alert_store( s => s.evaluations )
    const providers = use_provider_store( s => s.providers )
    const last_background_check = use_settings_store( s => s.last_background_check )

    const is_expired = use_provider_store( s => s.is_expired )

    // All enabled alerts from connected providers (including expired)
    const active_alerts = alerts.filter( a =>
        a.enabled && providers[ a.provider_id ]?.connected
    )

    // Split into valid and expired for different rendering
    const valid_alerts = active_alerts.filter( a => !is_expired( a.provider_id ) )
    const expired_provider_ids = [ ...new Set(
        active_alerts.filter( a => is_expired( a.provider_id ) ).map( a => a.provider_id )
    ) ]

    const has_any_provider = Object.keys( providers ).length > 0

    // Format last background check
    const format_last_check = () => {
        if( !last_background_check ) return `Never`
        return new Date( last_background_check ).toLocaleTimeString( [], { hour: `2-digit`, minute: `2-digit` } )
    }

    // Empty state: no providers connected
    if( !has_any_provider ) {
        return <>
            <TokenExpiryBanner />
            <EmptyState
                title="Connect a wearable"
                description="Connect your wearable device to start monitoring your health metrics."
                action_label="Go to Settings"
                on_action={ () => navigate( `/settings` ) }
            />
        </>
    }

    // Empty state: provider connected but no alerts created yet
    if( !alerts.length ) {
        return <>
            <TokenExpiryBanner />
            <EmptyState
                title="Create your first alert"
                description="Set up alerts to monitor when your biometric values drift outside their normal range."
                action_label="Create Alert"
                on_action={ () => navigate( `/alerts/new` ) }
            />
        </>
    }

    // Empty state: alerts exist but none are active (all disabled or no connected provider)
    if( !active_alerts.length ) {
        return <>
            <TokenExpiryBanner />
            <EmptyState
                title="No active alerts"
                description="All your alerts are currently disabled. Enable them in the Alerts page to resume monitoring."
                action_label="View Alerts"
                on_action={ () => navigate( `/alerts` ) }
            />
        </>
    }

    return <>

        <TokenExpiryBanner />

        <LastCheck>Last background check: { format_last_check() }</LastCheck>

        <Grid>

            { valid_alerts.map( alert =>
                <DashboardTile
                    key={ alert.id }
                    alert={ alert }
                    evaluation={ evaluations[ alert.id ] }
                />
            ) }

            { /* Expired provider tiles — orange with reconnect prompt */ }
            { expired_provider_ids.map( pid => {
                const provider_data = get_all_metrics().find( m => m.provider_id === pid )
                const provider_name = provider_data?.provider_name || pid
                return <Tile key={ `expired-${ pid }` } status="orange">
                    <ExpiredMessage>{ provider_name } connection expired</ExpiredMessage>
                    <ExpiredDetail>Reconnect to resume monitoring alerts for this provider.</ExpiredDetail>
                    <Button variant="secondary" onClick={ () => navigate( `/settings` ) }>Reconnect</Button>
                </Tile>
            } ) }

        </Grid>

    </>

}
