import { useEffect, useRef } from 'react'
import { log } from 'mentie'
import toast from 'react-hot-toast'
import { use_alert_store } from '../stores/alert_store.js'
import { use_settings_store } from '../stores/settings_store.js'
import { get_due_alerts } from '../modules/alerts/scheduler.js'
import { fetch_alert_data } from '../modules/alerts/runner.js'
import { send_notification } from '../modules/notifications/index.js'
import { get_all_metrics } from '../modules/providers/registry.js'

// Check interval: 60 seconds
const CHECK_INTERVAL_MS = 60_000

/**
 * Foreground alert scheduler — checks for due alerts every 60 seconds.
 * Data fetching runs on the main thread; evaluation is offloaded to a Web Worker.
 */
export const use_alert_scheduler = () => {

    const interval_ref = useRef( null )
    const worker_ref = useRef( null )

    useEffect( () => {

        // Create the Web Worker for offloading alert evaluation computation
        worker_ref.current = new Worker(
            new URL( '../workers/check_worker.js', import.meta.url ),
            { type: `module` }
        )

        // Handle evaluation results coming back from the worker
        worker_ref.current.addEventListener( `message`, ( event ) => {

            if( event.data?.type !== `ALERT_RESULT` ) return

            const { alert_id, result } = event.data
            const { set_evaluation } = use_alert_store.getState()
            set_evaluation( alert_id, result )

            // Show in-app toast for red alerts when the page is visible
            if( result.status === `red` && document.visibilityState === `visible` ) {

                const { alerts } = use_alert_store.getState()
                const alert = alerts.find( a => a.id === alert_id )
                if( !alert ) return

                const all_metrics = get_all_metrics()
                const metric_def = all_metrics.find( m => m.id === alert.metric_id && m.provider_id === alert.provider_id )
                const metric_label = metric_def?.label || alert.metric_id
                const unit = metric_def?.unit || ``
                const direction = result.current_value > result.mean ? `above` : `below`

                toast.error(
                    `${ metric_label } Alert — Your ${ metric_label } is ${ result.current_value }${ unit }, which is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } your ${ alert.lookback_days }-day mean of ${ result.mean.toFixed( 1 ) }${ unit }.`,
                    { duration: 8000 }
                )

                // Also fire a browser notification
                const { notifications_enabled } = use_settings_store.getState()
                if( notifications_enabled ) {
                    send_notification( {
                        title: `${ metric_label } Alert`,
                        body: `Your ${ metric_label } is ${ result.current_value }${ unit }, which is ${ result.z_score.toFixed( 1 ) } standard deviations ${ direction } your ${ alert.lookback_days }-day mean of ${ result.mean.toFixed( 1 ) }${ unit }.`,
                        icon: `/assets/logo192.png`,
                    } )
                }
            }

        } )

        const check_alerts = async () => {

            const { alerts, evaluations } = use_alert_store.getState()
            const { update_setting } = use_settings_store.getState()
            const enabled_alerts = alerts.filter( a => a.enabled )

            if( !enabled_alerts.length ) return

            // Find alerts that are due for checking
            const due = get_due_alerts( enabled_alerts, evaluations )
            if( !due.length ) return

            log.info( `${ due.length } alert(s) due for evaluation` )

            // Fetch data on the main thread, then send to worker for evaluation
            const worker_alerts = []

            for( const alert of due ) {

                const data = await fetch_alert_data( alert )
                if( !data ) {
                    // No data available — store a grey result directly
                    use_alert_store.getState().set_evaluation( alert.id, {
                        status: `grey`, z_score: 0, mean: 0, std_dev: 0,
                        current_value: null, checked_at: Date.now(),
                    } )
                    continue
                }

                worker_alerts.push( {
                    id: alert.id,
                    threshold_sigma: alert.threshold_sigma,
                    history_values: data.history_values,
                    current_value: data.current_value,
                } )
            }

            // Post all due alerts to the worker for evaluation
            if( worker_alerts.length && worker_ref.current ) {
                worker_ref.current.postMessage( { type: `CHECK_ALERTS`, alerts: worker_alerts } )
            }

            // Record the last background check time
            update_setting( `last_background_check`, Date.now() )

        }

        // Run immediately on mount, then every 60 seconds
        check_alerts()
        interval_ref.current = setInterval( check_alerts, CHECK_INTERVAL_MS )

        return () => {
            if( interval_ref.current ) clearInterval( interval_ref.current )
            if( worker_ref.current ) worker_ref.current.terminate()
        }

    }, [] )

}
