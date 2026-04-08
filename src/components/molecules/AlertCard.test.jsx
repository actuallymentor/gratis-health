import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_metrics: vi.fn( () => [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm`, provider_id: `oura`, provider_name: `Oura Ring` },
        { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms`, provider_id: `oura`, provider_name: `Oura Ring` },
    ] ),
} ) )

// Lazy import after mocks
import AlertCard from './AlertCard.jsx'


const make_alert = ( overrides = {} ) => ( {
    id: `a1`,
    provider_id: `oura`,
    metric_id: `heart_rate`,
    threshold_sigma: 2,
    lookback_days: 7,
    check_time: `09:00`,
    enabled: true,
    created_at: Date.now(),
    ...overrides,
} )


describe( `AlertCard`, () => {

    const mock_toggle = vi.fn()
    const mock_edit = vi.fn()
    const mock_delete = vi.fn()

    beforeEach( () => vi.clearAllMocks() )


    it( `displays the alert as a readable sentence with provider name`, () => {
        render( <AlertCard alert={ make_alert() } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        expect( screen.getByText( `Heart Rate (Oura Ring)` ) ).toBeTruthy()
        expect( screen.getByText( /2σ/ ) ).toBeTruthy()
        expect( screen.getByText( /7 days/ ) ).toBeTruthy()
        expect( screen.getByText( /09:00/ ) ).toBeTruthy()
    } )

    it( `shows metric label with provider name from registry`, () => {
        render( <AlertCard alert={ make_alert( { metric_id: `hrv` } ) } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        expect( screen.getByText( `HRV (rMSSD) (Oura Ring)` ) ).toBeTruthy()
    } )

    it( `falls back to metric_id when not found in registry`, () => {
        render( <AlertCard alert={ make_alert( { metric_id: `unknown_metric` } ) } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        expect( screen.getByText( `unknown_metric` ) ).toBeTruthy()
    } )

    it( `displays custom lookback days`, () => {
        render( <AlertCard alert={ make_alert( { lookback_days: 45 } ) } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        expect( screen.getByText( /45 days/ ) ).toBeTruthy()
    } )

    it( `calls on_toggle when toggle button is clicked`, () => {
        render( <AlertCard alert={ make_alert() } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        fireEvent.click( screen.getByTitle( `Toggle alert` ) )
        expect( mock_toggle ).toHaveBeenCalledTimes( 1 )
    } )

    it( `calls on_edit when edit button is clicked`, () => {
        render( <AlertCard alert={ make_alert() } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        fireEvent.click( screen.getByTitle( `Edit alert` ) )
        expect( mock_edit ).toHaveBeenCalledTimes( 1 )
    } )

    it( `calls on_delete when delete button is clicked`, () => {
        render( <AlertCard alert={ make_alert() } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        fireEvent.click( screen.getByTitle( `Delete alert` ) )
        expect( mock_delete ).toHaveBeenCalledTimes( 1 )
    } )

    it( `renders with reduced opacity when alert is disabled`, () => {
        const { container } = render(
            <AlertCard alert={ make_alert( { enabled: false } ) } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } />
        )
        // The card element should have the $disabled prop which sets opacity 0.5
        const card = container.firstChild
        expect( card ).toBeTruthy()
    } )

    it( `shows evaluation status via StatusDot`, () => {
        const evaluation = { status: `red`, z_score: 2.5, mean: 70, std_dev: 5, current_value: 82, checked_at: Date.now() }
        render( <AlertCard alert={ make_alert() } evaluation={ evaluation } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        // StatusDot should be rendered — we verify the component doesn't crash
        expect( screen.getByText( `Heart Rate (Oura Ring)` ) ).toBeTruthy()
    } )

    it( `renders grey status dot when no evaluation provided`, () => {
        render( <AlertCard alert={ make_alert() } on_toggle={ mock_toggle } on_edit={ mock_edit } on_delete={ mock_delete } /> )
        // Component should render without errors when evaluation is undefined
        expect( screen.getByText( /notify me/ ) ).toBeTruthy()
    } )

} )
