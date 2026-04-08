import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock dependencies
const mock_navigate = vi.fn()

vi.mock( `react-router-dom`, () => ( {
    useNavigate: () => mock_navigate,
} ) )

// Alert store mock — configurable per test
let mock_alerts = []
let mock_evaluations = {}

vi.mock( `../../stores/alert_store.js`, () => ( {
    use_alert_store: vi.fn( ( selector ) => selector( {
        alerts: mock_alerts,
        evaluations: mock_evaluations,
    } ) ),
} ) )

// Provider store mock — configurable per test
let mock_providers = {}
let mock_is_expired = vi.fn( () => false )

vi.mock( `../../stores/provider_store.js`, () => ( {
    use_provider_store: vi.fn( ( selector ) => selector( {
        providers: mock_providers,
        is_expired: mock_is_expired,
    } ) ),
} ) )

// Settings store mock
let mock_last_background_check = null

vi.mock( `../../stores/settings_store.js`, () => ( {
    use_settings_store: vi.fn( ( selector ) => selector( {
        last_background_check: mock_last_background_check,
    } ) ),
} ) )

vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_metrics: vi.fn( () => [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm`, provider_id: `oura`, provider_name: `Oura Ring` },
        { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms`, provider_id: `oura`, provider_name: `Oura Ring` },
    ] ),
} ) )

// Mock use_metrics hook — returns empty data by default
vi.mock( `../../hooks/use_metrics.js`, () => ( {
    use_metrics: vi.fn( () => ( { data_points: [], is_loading: false, last_synced: null } ) ),
} ) )

// Mock TokenExpiryBanner — renders nothing by default
vi.mock( `../molecules/TokenExpiryBanner.jsx`, () => ( {
    default: () => null,
} ) )

// Lazy import after mocks
import DashboardPage from './DashboardPage.jsx'


describe( `DashboardPage`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        mock_alerts = []
        mock_evaluations = {}
        mock_providers = {}
        mock_last_background_check = null
        mock_is_expired.mockReturnValue( false )
    } )


    it( `shows "Connect a wearable" when no providers are connected`, () => {
        render( <DashboardPage /> )
        expect( screen.getByText( `Connect a wearable` ) ).toBeTruthy()
        expect( screen.getByText( /Connect your wearable device/ ) ).toBeTruthy()
    } )

    it( `navigates to /settings when "Go to Settings" is clicked`, () => {
        render( <DashboardPage /> )
        fireEvent.click( screen.getByText( `Go to Settings` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

    it( `shows "Create your first alert" when provider connected but no alerts`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        render( <DashboardPage /> )
        expect( screen.getByText( `Create your first alert` ) ).toBeTruthy()
    } )

    it( `navigates to /alerts/new when "Create Alert" is clicked`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        render( <DashboardPage /> )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/alerts/new` )
    } )

    it( `shows "Last background check: Never" when no check has run`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [ { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } ]
        render( <DashboardPage /> )
        expect( screen.getByText( /Last background check: Never/ ) ).toBeTruthy()
    } )

    it( `shows formatted time for last background check`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [ { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } ]
        mock_last_background_check = new Date( `2026-04-07T14:30:00` ).getTime()
        render( <DashboardPage /> )
        // Should contain a formatted time string (not "Never")
        expect( screen.queryByText( /Last background check: Never/ ) ).toBeNull()
        expect( screen.getByText( /Last background check:/ ) ).toBeTruthy()
    } )

    it( `renders metric tiles for active enabled alerts`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
            { id: `a2`, provider_id: `oura`, metric_id: `hrv`, enabled: true, threshold_sigma: 2, lookback_days: 30, check_time: `09:00` },
        ]
        mock_evaluations = {
            a1: { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72, checked_at: Date.now() },
        }
        render( <DashboardPage /> )
        expect( screen.getByText( `Heart Rate` ) ).toBeTruthy()
        expect( screen.getByText( `HRV (rMSSD)` ) ).toBeTruthy()
    } )

    it( `shows "No active alerts" when all alerts are disabled`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: false, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
        ]
        render( <DashboardPage /> )
        // Should show "No active alerts" — not "Create your first alert" since alerts exist
        expect( screen.getByText( `No active alerts` ) ).toBeTruthy()
        expect( screen.getByText( /All your alerts are currently disabled/ ) ).toBeTruthy()
    } )

    it( `navigates to /alerts when "View Alerts" is clicked from disabled state`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: false, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
        ]
        render( <DashboardPage /> )
        fireEvent.click( screen.getByText( `View Alerts` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/alerts` )
    } )

    it( `shows expired provider tile with reconnect prompt`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() - 1000 } }
        mock_alerts = [ { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } ]
        mock_is_expired.mockReturnValue( true )
        render( <DashboardPage /> )
        expect( screen.getByText( /connection expired/ ) ).toBeTruthy()
        expect( screen.getByText( `Reconnect` ) ).toBeTruthy()
    } )

    it( `navigates to /settings when expired provider Reconnect is clicked`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() - 1000 } }
        mock_alerts = [ { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } ]
        mock_is_expired.mockReturnValue( true )
        render( <DashboardPage /> )
        fireEvent.click( screen.getByText( `Reconnect` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

    // State transitions and mixed evaluation states

    it( `renders tiles for multiple alerts with different statuses`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
            { id: `a2`, provider_id: `oura`, metric_id: `hrv`, enabled: true, threshold_sigma: 2, lookback_days: 30, check_time: `09:00` },
        ]
        mock_evaluations = {
            a1: { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72, checked_at: Date.now() },
            a2: { status: `red`, z_score: 2.5, mean: 45, std_dev: 8, current_value: 65, checked_at: Date.now() },
        }
        render( <DashboardPage /> )
        // Both tiles should render
        expect( screen.getByText( `Heart Rate` ) ).toBeTruthy()
        expect( screen.getByText( `HRV (rMSSD)` ) ).toBeTruthy()
    } )

    it( `only renders tiles for enabled alerts, not disabled`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
            { id: `a2`, provider_id: `oura`, metric_id: `hrv`, enabled: false, threshold_sigma: 2, lookback_days: 30, check_time: `09:00` },
        ]
        render( <DashboardPage /> )
        expect( screen.getByText( `Heart Rate` ) ).toBeTruthy()
        expect( screen.queryByText( `HRV (rMSSD)` ) ).toBeNull()
    } )

    it( `shows tile with grey status when alert has no evaluation`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` },
        ]
        mock_evaluations = {} // No evaluations yet
        render( <DashboardPage /> )
        expect( screen.getByText( `Heart Rate` ) ).toBeTruthy()
        // Tile should render even without evaluation (grey state)
        expect( screen.getByText( `--` ) ).toBeTruthy()
    } )

    it( `shows create alert prompt when provider exists but is not connected`, () => {
        // Provider key exists but connected: false — still counted as "has provider"
        mock_providers = { oura: { connected: false } }
        render( <DashboardPage /> )
        expect( screen.getByText( `Create your first alert` ) ).toBeTruthy()
    } )

    it( `shows formatted timestamp when last_background_check is set`, () => {
        mock_providers = { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } }
        mock_alerts = [ { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, enabled: true, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } ]
        mock_last_background_check = new Date( 2026, 3, 8, 14, 30 ).getTime()
        render( <DashboardPage /> )
        // Should contain the formatted time, not "Never"
        const check_text = screen.getByText( /Last background check:/ )
        expect( check_text.textContent ).not.toContain( `Never` )
    } )

} )
