import { use_alert_store } from '../stores/alert_store.js'

/**
 * Hook for alert CRUD operations and evaluation state
 * @returns {{ alerts: Object[], evaluations: Object, add_alert: Function, remove_alert: Function, toggle_alert: Function, update_alert: Function }}
 */
export const use_alerts = () => {

    const alerts = use_alert_store( s => s.alerts )
    const evaluations = use_alert_store( s => s.evaluations )
    const add_alert = use_alert_store( s => s.add_alert )
    const remove_alert = use_alert_store( s => s.remove_alert )
    const toggle_alert = use_alert_store( s => s.toggle_alert )
    const update_alert = use_alert_store( s => s.update_alert )

    return { alerts, evaluations, add_alert, remove_alert, toggle_alert, update_alert }

}
