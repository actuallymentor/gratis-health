import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, act } from '@testing-library/react'

// Mock all dependencies
const mock_load_providers = vi.fn()
const mock_load_alerts = vi.fn()
const mock_load_settings = vi.fn()
const mock_disconnect_provider = vi.fn()
const mock_merge_evaluations = vi.fn()
const mock_update_setting = vi.fn()

let mock_providers_state = {}
let mock_alerts_state = []

vi.mock( `./stores/provider_store.js`, () => ( {
    use_provider_store: Object.assign(
        vi.fn( ( selector ) => selector( {
            load_providers: mock_load_providers,
        } ) ),
        {
            getState: vi.fn( () => ( {
                providers: mock_providers_state,
                disconnect_provider: mock_disconnect_provider,
                is_expired: vi.fn( () => false ),
            } ) ),
        }
    ),
} ) )

vi.mock( `./stores/alert_store.js`, () => ( {
    use_alert_store: Object.assign(
        vi.fn( ( selector ) => selector( {
            load_alerts: mock_load_alerts,
        } ) ),
        {
            getState: vi.fn( () => ( {
                alerts: mock_alerts_state,
                merge_evaluations: mock_merge_evaluations,
            } ) ),
        }
    ),
} ) )

vi.mock( `./stores/settings_store.js`, () => ( {
    use_settings_store: Object.assign(
        vi.fn( ( selector ) => selector( {
            load_settings: mock_load_settings,
            last_background_check: null,
        } ) ),
        {
            getState: vi.fn( () => ( {
                update_setting: mock_update_setting,
            } ) ),
        }
    ),
} ) )

const mock_open_db = vi.fn( () => Promise.resolve() )
const mock_prune_old_data = vi.fn()
const mock_load_evaluations_from_idb = vi.fn( () => Promise.resolve( [] ) )
const mock_load_setting_from_idb = vi.fn( () => Promise.resolve( null ) )

vi.mock( `./modules/storage/indexed_db.js`, () => ( {
    open_db: ( ...args ) => mock_open_db( ...args ),
    prune_old_data: ( ...args ) => mock_prune_old_data( ...args ),
    load_evaluations_from_idb: ( ...args ) => mock_load_evaluations_from_idb( ...args ),
    load_setting_from_idb: ( ...args ) => mock_load_setting_from_idb( ...args ),
} ) )

vi.mock( `./modules/providers/registry.js`, () => ( {
    get_all_providers: vi.fn( () => [] ),
    get_all_metrics: vi.fn( () => [] ),
} ) )

// Mock hooks that have side effects
vi.mock( `./hooks/use_alert_scheduler.js`, () => ( {
    use_alert_scheduler: vi.fn(),
} ) )

// Mock react-router-dom
vi.mock( `react-router-dom`, () => ( {
    BrowserRouter: ( { children } ) => <div>{ children }</div>,
    Routes: ( { children } ) => <div>{ children }</div>,
    Route: () => null,
    Navigate: () => null,
    useNavigate: () => vi.fn(),
    NavLink: ( { children, to } ) => <a href={ to }>{ children }</a>,
} ) )

vi.mock( `use-query-params`, () => ( {
    QueryParamProvider: ( { children } ) => <div>{ children }</div>,
} ) )

vi.mock( `use-query-params/adapters/react-router-6`, () => ( {
    ReactRouter6Adapter: {},
} ) )

vi.mock( `react-hot-toast`, () => ( {
    Toaster: () => null,
    default: { error: vi.fn() },
} ) )

vi.mock( `mentie`, () => ( {
    log: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
} ) )

// Mock NavBar and Routes to avoid pulling in the full component tree
vi.mock( `./components/atoms/NavBar.jsx`, () => ( {
    default: () => <nav data-testid="navbar">NavBar</nav>,
} ) )

vi.mock( `./routes/Routes.jsx`, () => ( {
    default: () => <div data-testid="routes">Routes</div>,
} ) )

import App from './App.jsx'


describe( `App initialization`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        mock_providers_state = {}
        mock_alerts_state = []
    } )


    it( `hydrates all stores on mount`, async () => {
        await act( async () => {
            render( <App /> )
        } )

        expect( mock_load_providers ).toHaveBeenCalledTimes( 1 )
        expect( mock_load_alerts ).toHaveBeenCalledTimes( 1 )
        expect( mock_load_settings ).toHaveBeenCalledTimes( 1 )
    } )

    it( `opens IndexedDB on startup`, async () => {
        await act( async () => {
            render( <App /> )
        } )

        expect( mock_open_db ).toHaveBeenCalledTimes( 1 )
    } )

    it( `prunes old data after opening IDB`, async () => {
        mock_alerts_state = [
            { lookback_days: 30 },
            { lookback_days: 90 },
        ]

        await act( async () => {
            render( <App /> )
        } )

        // Wait for IDB open promise
        await act( async () => {
            await new Promise( r => setTimeout( r, 10 ) )
        } )

        // Retention = max(90 + 30, 120) = 120
        expect( mock_prune_old_data ).toHaveBeenCalledWith( 120 )
    } )

    it( `uses minimum 120-day retention when alerts have short lookback`, async () => {
        mock_alerts_state = [ { lookback_days: 7 } ]

        await act( async () => {
            render( <App /> )
        } )

        await act( async () => {
            await new Promise( r => setTimeout( r, 10 ) )
        } )

        // Retention = max(7 + 30, 120) = 120
        expect( mock_prune_old_data ).toHaveBeenCalledWith( 120 )
    } )

    it( `renders NavBar and Routes`, async () => {
        const { getByTestId } = await act( async () => render( <App /> ) )

        expect( getByTestId( `navbar` ) ).toBeTruthy()
        expect( getByTestId( `routes` ) ).toBeTruthy()
    } )

} )
