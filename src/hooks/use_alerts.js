import { use_alert_store } from '../stores/alert_store.js'

/**
 * Hook for alert CRUD operations and evaluation state
 * @returns {{ alerts, evaluations, load_alerts, add_alert, remove_alert, toggle_alert, update_alert, set_evaluation, merge_evaluations }}
 */
export const use_alerts = () => {

    const alerts = use_alert_store( s => s.alerts )
    const evaluations = use_alert_store( s => s.evaluations )
    const load_alerts = use_alert_store( s => s.load_alerts )
    const add_alert = use_alert_store( s => s.add_alert )
    const remove_alert = use_alert_store( s => s.remove_alert )
    const toggle_alert = use_alert_store( s => s.toggle_alert )
    const update_alert = use_alert_store( s => s.update_alert )
    const set_evaluation = use_alert_store( s => s.set_evaluation )
    const merge_evaluations = use_alert_store( s => s.merge_evaluations )

    return { alerts, evaluations, load_alerts, add_alert, remove_alert, toggle_alert, update_alert, set_evaluation, merge_evaluations }

}
