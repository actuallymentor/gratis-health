import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { QueryParamProvider } from 'use-query-params'
import { ReactRouter6Adapter } from 'use-query-params/adapters/react-router-6'
import { Toaster } from 'react-hot-toast'
import { log } from 'mentie'

import AppRoutes from './routes/Routes.jsx'
import NavBar from './components/atoms/NavBar.jsx'
import { use_provider_store } from './stores/provider_store.js'
import { use_alert_store } from './stores/alert_store.js'
import { use_settings_store } from './stores/settings_store.js'
import { open_db, prune_old_data, load_evaluations_from_idb, load_setting_from_idb } from './modules/storage/indexed_db.js'
import { use_alert_scheduler } from './hooks/use_alert_scheduler.js'
import { get_all_providers } from './modules/providers/registry.js'

function AppContent() {

    const load_providers = use_provider_store( s => s.load_providers )
    const load_alerts = use_alert_store( s => s.load_alerts )
    const load_settings = use_settings_store( s => s.load_settings )

    // Hydrate stores and initialize database on mount
    useEffect( () => {

        log.info( `Gratis Health Monitor starting up` )

        load_providers()
        load_alerts()
        load_settings()

        // Validate tokens for all connected providers on startup
        // Skip expired tokens — the UI handles that state separately
        const validate_connected_tokens = async () => {
            const { providers, disconnect_provider, is_expired } = use_provider_store.getState()
            for( const provider_module of get_all_providers() ) {
                const data = providers[ provider_module.id ]
                if( !data?.access_token ) continue

                // Expired tokens are handled by the UI (orange state) — don't disconnect
                if( is_expired( provider_module.id ) ) {
                    log.info( `Token for ${ provider_module.id } is expired — showing expired state` )
                    continue
                }

                try {
                    const { valid } = await provider_module.validate_token( data.access_token )
                    if( !valid ) {
                        log.warn( `Token for ${ provider_module.id } is invalid, disconnecting` )
                        disconnect_provider( provider_module.id )
                    }
                } catch ( err ) {
                    log.warn( `Token validation failed for ${ provider_module.id }:`, err.message )
                }
            }
        }
        validate_connected_tokens()

        // Open IndexedDB and prune old data based on longest alert lookback + 30 days
        open_db().then( () => {
            const { alerts } = use_alert_store.getState()
            const max_lookback = alerts.reduce( ( max, a ) => Math.max( max, a.lookback_days || 0 ), 0 )
            const retention_days = Math.max( max_lookback + 30, 120 )
            prune_old_data( retention_days )
        } )

    }, [] )

    // Listen for evaluation updates from the service worker
    useEffect( () => {

        const handle_sw_message = async ( event ) => {

            if( event.data?.type !== `EVALUATIONS_UPDATED` ) return

            // Merge evaluation results written by the SW into the Zustand store
            try {
                const idb_evals = await load_evaluations_from_idb()
                const evals_map = Object.fromEntries( idb_evals.map( e => [ e.alert_id, e ] ) )
                use_alert_store.getState().merge_evaluations( evals_map )
            } catch { /* non-critical */ }

            // Sync last_background_check timestamp from IDB
            try {
                const last_check = await load_setting_from_idb( `last_background_check` )
                if( last_check ) {
                    use_settings_store.getState().update_setting( `last_background_check`, last_check )
                }
            } catch { /* non-critical */ }

        }

        navigator.serviceWorker?.addEventListener( `message`, handle_sw_message )
        return () => navigator.serviceWorker?.removeEventListener( `message`, handle_sw_message )

    }, [] )

    // Start the foreground alert check loop
    use_alert_scheduler()

    return <>
        <NavBar />
        <AppRoutes />
    </>

}

export default function App() {

    return <BrowserRouter>
        <QueryParamProvider adapter={ ReactRouter6Adapter }>
            <Toaster
                position="top-right"
                toastOptions={ {
                    style: {
                        background: `#1a1a1a`,
                        color: `#e0e0e0`,
                        border: `1px solid #333`,
                    },
                } }
            />
            <AppContent />
        </QueryParamProvider>
    </BrowserRouter>

}
