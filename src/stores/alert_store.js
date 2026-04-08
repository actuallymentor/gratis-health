import { create } from 'zustand'
import { v4 as uuid } from 'uuid'
import { log } from 'mentie'
import { get_local, set_local } from '../modules/storage/local_storage.js'
import { save_alerts_to_idb, load_evaluations_from_idb, save_evaluation_to_idb } from '../modules/storage/indexed_db.js'
import { get_all_metrics } from '../modules/providers/registry.js'

const STORAGE_KEY = `alerts`
const EVALUATIONS_KEY = `evaluations`

/**
 * Persist alerts to both localStorage (fast reads) and IndexedDB (service worker access)
 * The IDB copy is enriched with metric_label and unit so the SW can produce readable notifications
 * @param {Object[]} alerts
 */
const persist_alerts = ( alerts ) => {

    set_local( STORAGE_KEY, alerts )

    // Enrich alerts with metric metadata for service worker (can't import provider registry)
    const all_metrics = get_all_metrics()
    const enriched = alerts.map( alert => {
        const metric_def = all_metrics.find(
            m => m.id === alert.metric_id && m.provider_id === alert.provider_id
        )
        return {
            ...alert,
            metric_label: metric_def?.label || alert.metric_id,
            unit: metric_def?.unit || ``,
        }
    } )

    // IndexedDB write is async — fire and forget, errors are logged internally
    save_alerts_to_idb( enriched ).catch( () => {} )

    // Notify service worker so it can re-register periodic sync with updated interval
    navigator.serviceWorker?.ready?.then( reg => {
        reg.active?.postMessage( { type: `ALERTS_UPDATED` } )
    } ).catch( () => {} )

}

/**
 * Zustand store for managing alerts and their evaluation results
 */
export const use_alert_store = create( ( set, get ) => ( {

    // Array of alert definitions
    alerts: [],

    // Map of alert_id -> evaluation result
    evaluations: {},

    /**
     * Hydrate alerts and evaluations from localStorage, merging any SW-written IDB evaluations
     */
    load_alerts: async () => {

        const stored = get_local( STORAGE_KEY ) || []
        const stored_evals = get_local( EVALUATIONS_KEY ) || {}

        // Merge evaluations from IndexedDB (service worker may have written there)
        try {
            const idb_evals = await load_evaluations_from_idb()
            for( const e of idb_evals ) {
                const existing = stored_evals[ e.alert_id ]
                if( !existing || e.checked_at > existing.checked_at ) {
                    stored_evals[ e.alert_id ] = e
                }
            }
        } catch { /* IDB may not be available in tests */ }

        log.debug( `Loaded ${ stored.length } alert(s) from storage` )
        set( { alerts: stored, evaluations: stored_evals } )

    },

    /**
     * Create a new alert
     * @param {Object} alert_data - Alert fields (without id and created_at)
     * @returns {Object} The created alert
     */
    add_alert: ( alert_data ) => {

        const alert = {
            id: uuid(),
            created_at: Date.now(),
            enabled: true,
            ...alert_data,
        }

        const alerts = [ ...get().alerts, alert ]
        set( { alerts } )
        persist_alerts( alerts )
        log.info( `Alert created: ${ alert.id }` )
        return alert

    },

    /**
     * Update an existing alert
     * @param {string} alert_id
     * @param {Object} updates - Partial alert fields to merge
     */
    update_alert: ( alert_id, updates ) => {

        const alerts = get().alerts.map( a =>
            a.id === alert_id ? { ...a, ...updates } : a
        )

        set( { alerts } )
        persist_alerts( alerts )

    },

    /**
     * Remove an alert by ID
     * @param {string} alert_id
     */
    remove_alert: ( alert_id ) => {

        const alerts = get().alerts.filter( a => a.id !== alert_id )
        const remaining_evaluations = { ...get().evaluations }
        delete remaining_evaluations[ alert_id ]

        set( { alerts, evaluations: remaining_evaluations } )
        persist_alerts( alerts )
        set_local( EVALUATIONS_KEY, remaining_evaluations )
        log.info( `Alert removed: ${ alert_id }` )

    },

    /**
     * Toggle an alert's enabled state
     * @param {string} alert_id
     */
    toggle_alert: ( alert_id ) => {

        const alerts = get().alerts.map( a =>
            a.id === alert_id ? { ...a, enabled: !a.enabled } : a
        )

        set( { alerts } )
        persist_alerts( alerts )

    },

    /**
     * Store an evaluation result for an alert, persisted to localStorage
     * @param {string} alert_id
     * @param {Object} result - Evaluation result
     */
    set_evaluation: ( alert_id, result ) => {
        const evaluations = {
            ...get().evaluations,
            [ alert_id ]: result,
        }
        set( { evaluations } )
        set_local( EVALUATIONS_KEY, evaluations )

        // Also persist to IndexedDB so the service worker sees it (prevents duplicate checks)
        save_evaluation_to_idb( alert_id, result ).catch( () => {} )
    },

    /**
     * Merge evaluation results from IndexedDB (written by service worker)
     * Keeps the newer checked_at when both exist
     * @param {Object} incoming - Map of alert_id -> evaluation result
     */
    merge_evaluations: ( incoming ) => {

        const current = { ...get().evaluations }
        let changed = false

        for( const [ alert_id, result ] of Object.entries( incoming ) ) {
            const existing = current[ alert_id ]
            if( !existing || result.checked_at > existing.checked_at ) {
                current[ alert_id ] = result
                changed = true
            }
        }

        if( changed ) {
            set( { evaluations: current } )
            set_local( EVALUATIONS_KEY, current )
        }

    },

} ) )
