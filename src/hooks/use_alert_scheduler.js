import { useEffect, useRef } from 'react'
import { log } from 'mentie'
import toast from 'react-hot-toast'
import { use_alert_store } from '../stores/alert_store.js'
import { use_settings_store } from '../stores/settings_store.js'
import { get_due_alerts } from '../modules/alerts/scheduler.js'
import { run_alert_check } from '../modules/alerts/runner.js'
import { get_all_metrics } from '../modules/providers/registry.js'

// Check interval: 60 seconds
const CHECK_INTERVAL_MS = 60_000

/**
 * Foreground alert scheduler — checks for due alerts every 60 seconds
 */
export const use_alert_scheduler = () => {

    const interval_ref = useRef( null )

    useEffect( () => {

        const check_alerts = async () => {

            const { alerts, evaluations, set_evaluation } = use_alert_store.getState()
            const { update_setting } = use_settings_store.getState()
            const enabled_alerts = alerts.filter( a => a.enabled )

            if( !enabled_alerts.length ) return

            // Find alerts that are due for checking
            const due = get_due_alerts( enabled_alerts, evaluations )
            if( !due.length ) return

            log.info( `${ due.length } alert(s) due for evaluation` )

            for( const alert of due ) {

                const result = await run_alert_check( alert )
                set_evaluation( alert.id, result )

                // Show in-app toast for red alerts when the page is visible
                if( result.status === `red` && document.visibilityState === `visible` ) {
                    const all_metrics = get_all_metrics()
                    const metric_def = all_metrics.find( m => m.id === alert.metric_id && m.provider_id === alert.provider_id )
                    const metric_label = metric_def?.label || alert.metric_id
                    const unit = metric_def?.unit || ``
                    const direction = result.current_value > result.mean ? `above` : `below`

                    toast.error(
                        `${ metric_label } Alert — Your ${ metric_label } is ${ result.current_value }${ unit }, which is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } your ${ alert.lookback_days }-day mean of ${ result.mean.toFixed( 1 ) }${ unit }.`,
                        { duration: 8000 }
                    )
                }

            }

            // Record the last background check time
            update_setting( `last_background_check`, Date.now() )

        }

        // Run immediately on mount, then every 60 seconds
        check_alerts()
        interval_ref.current = setInterval( check_alerts, CHECK_INTERVAL_MS )

        return () => {
            if( interval_ref.current ) clearInterval( interval_ref.current )
        }

    }, [] )

}
