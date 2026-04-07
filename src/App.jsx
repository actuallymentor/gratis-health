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
import { open_db, prune_old_data } from './modules/storage/indexed_db.js'
import { use_alert_scheduler } from './hooks/use_alert_scheduler.js'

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

        // Open IndexedDB and prune old data
        open_db().then( () => prune_old_data() )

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
