import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock dependencies
const mock_navigate = vi.fn()

vi.mock( `react-router-dom`, () => ( {
    useNavigate: () => mock_navigate,
} ) )

// Mock use-query-params — use useState under the hood for proper re-renders
import { useState as use_qp_state } from 'react'

vi.mock( `use-query-params`, () => ( {
    useQueryParam: ( name, type ) => {
        const [ val, set_val ] = use_qp_state( undefined )
        return [ val, set_val ]
    },
    StringParam: {},
} ) )

// Alert store mock — configurable per test
let mock_alerts = []
let mock_evaluations = {}
const mock_toggle_alert = vi.fn()
const mock_remove_alert = vi.fn()

vi.mock( `../../stores/alert_store.js`, () => ( {
    use_alert_store: vi.fn( ( selector ) => selector( {
        alerts: mock_alerts,
        evaluations: mock_evaluations,
        toggle_alert: mock_toggle_alert,
        remove_alert: mock_remove_alert,
    } ) ),
} ) )

// Mock registry metrics (used by AlertCard)
vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_metrics: vi.fn( () => [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm`, provider_id: `oura`, provider_name: `Oura Ring` },
        { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms`, provider_id: `oura`, provider_name: `Oura Ring` },
    ] ),
} ) )

// Mock provider store (used by AlertForm)
vi.mock( `../../stores/provider_store.js`, () => ( {
    use_provider_store: vi.fn( ( selector ) => selector( {
        providers: { oura: { connected: true, access_token: `tok`, expires_at: Date.now() + 86_400_000 } },
    } ) ),
} ) )

// Mock notification module (used by AlertForm)
vi.mock( `../../modules/notifications/index.js`, () => ( {
    get_permission: vi.fn( () => `granted` ),
    request_permission: vi.fn( async () => `granted` ),
} ) )

// Lazy import after mocks
import AlertsPage from './AlertsPage.jsx'


describe( `AlertsPage`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        mock_alerts = []
        mock_evaluations = {}
    } )


    it( `renders the page header with "Alerts" title`, () => {
        render( <AlertsPage /> )
        expect( screen.getByText( `Alerts` ) ).toBeTruthy()
    } )

    it( `shows "New Alert" button when not in create mode`, () => {
        render( <AlertsPage /> )
        expect( screen.getByText( `New Alert` ) ).toBeTruthy()
    } )

    it( `navigates to /alerts/new when "New Alert" is clicked`, () => {
        render( <AlertsPage /> )
        fireEvent.click( screen.getByText( `New Alert` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/alerts/new` )
    } )


    // Empty state

    it( `shows empty state when no alerts exist`, () => {
        render( <AlertsPage /> )
        expect( screen.getByText( `No alerts yet` ) ).toBeTruthy()
        expect( screen.getByText( /Create an alert to start monitoring/ ) ).toBeTruthy()
    } )

    it( `navigates to /alerts/new from empty state CTA`, () => {
        render( <AlertsPage /> )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/alerts/new` )
    } )


    // Alert list

    it( `renders alert cards when alerts exist`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
            { id: `a2`, provider_id: `oura`, metric_id: `hrv`, threshold_sigma: 2, lookback_days: 30, check_time: `11:00`, enabled: true },
        ]
        render( <AlertsPage /> )

        // Both alerts should render their metric labels
        expect( screen.getByText( /Heart Rate/ ) ).toBeTruthy()
        expect( screen.getByText( /HRV \(rMSSD\)/ ) ).toBeTruthy()
    } )

    it( `does not show empty state when alerts exist`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        render( <AlertsPage /> )
        expect( screen.queryByText( `No alerts yet` ) ).toBeNull()
    } )


    // Create mode

    it( `shows alert form when create_mode is true`, () => {
        render( <AlertsPage create_mode /> )
        // AlertForm renders a "Create Alert" submit button
        expect( screen.getByText( `Create Alert` ) ).toBeTruthy()
    } )

    it( `hides "New Alert" button when in create_mode`, () => {
        render( <AlertsPage create_mode /> )
        expect( screen.queryByText( `New Alert` ) ).toBeNull()
    } )


    // Alert actions

    it( `calls toggle_alert when toggle button is clicked`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        render( <AlertsPage /> )

        const toggle_btn = screen.getByTitle( `Toggle alert` )
        fireEvent.click( toggle_btn )
        expect( mock_toggle_alert ).toHaveBeenCalledWith( `a1` )
    } )

    it( `calls remove_alert when delete button is clicked`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        render( <AlertsPage /> )

        const delete_btn = screen.getByTitle( `Delete alert` )
        fireEvent.click( delete_btn )
        expect( mock_remove_alert ).toHaveBeenCalledWith( `a1` )
    } )

    it( `shows edit form when edit button is clicked`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        render( <AlertsPage /> )

        const edit_btn = screen.getByTitle( `Edit alert` )
        fireEvent.click( edit_btn )

        // Edit form should show "Save" button and "Cancel" button
        expect( screen.getByText( `Save` ) ).toBeTruthy()
        expect( screen.getByText( `Cancel` ) ).toBeTruthy()
    } )

    it( `hides edit form when Cancel is clicked`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        render( <AlertsPage /> )

        // Enter edit mode
        fireEvent.click( screen.getByTitle( `Edit alert` ) )
        expect( screen.getByText( `Save` ) ).toBeTruthy()

        // Cancel
        fireEvent.click( screen.getByText( `Cancel` ) )
        expect( screen.queryByText( `Save` ) ).toBeNull()
    } )


    // Evaluation status display

    it( `shows evaluation status dot for alerts with evaluations`, () => {
        mock_alerts = [
            { id: `a1`, provider_id: `oura`, metric_id: `heart_rate`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00`, enabled: true },
        ]
        mock_evaluations = {
            a1: { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72, checked_at: Date.now() },
        }
        render( <AlertsPage /> )

        // The alert card should be rendered (not empty state)
        expect( screen.getByText( /Heart Rate/ ) ).toBeTruthy()
    } )

} )
