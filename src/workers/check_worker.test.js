import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock evaluate_alert to control test outcomes
const mock_evaluate_alert = vi.fn()

vi.mock( `../modules/alerts/evaluate.js`, () => ( {
    evaluate_alert: ( ...args ) => mock_evaluate_alert( ...args ),
} ) )

// Simulate the worker's message handler logic directly (workers can't run in jsdom)
// This mirrors check_worker.js's self.addEventListener('message') handler
const handle_message = async ( data, post_message ) => {

    const { type, alerts } = data
    if( type !== `CHECK_ALERTS` ) return

    for( const alert of alerts ) {
        if( alert.history_values && alert.current_value != null ) {

            const result = mock_evaluate_alert(
                { threshold_sigma: alert.threshold_sigma },
                alert.history_values,
                alert.current_value,
            )

            post_message( {
                type: `ALERT_RESULT`,
                alert_id: alert.id,
                result: { ...result, checked_at: Date.now() },
            } )
        }
    }
}


describe( `check_worker message handler`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
    } )


    it( `evaluates an alert and posts result`, async () => {
        const post = vi.fn()
        mock_evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72 } )

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ {
                id: `a1`,
                threshold_sigma: 2,
                history_values: [ 68, 70, 72 ],
                current_value: 72,
            } ],
        }, post )

        expect( mock_evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 2 }, [ 68, 70, 72 ], 72 )
        expect( post ).toHaveBeenCalledTimes( 1 )
        expect( post ).toHaveBeenCalledWith( expect.objectContaining( {
            type: `ALERT_RESULT`,
            alert_id: `a1`,
            result: expect.objectContaining( { status: `green`, checked_at: expect.any( Number ) } ),
        } ) )
    } )

    it( `evaluates multiple alerts in one message`, async () => {
        const post = vi.fn()
        mock_evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.3, mean: 50, std_dev: 10, current_value: 53 } )

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [
                { id: `a1`, threshold_sigma: 2, history_values: [ 50, 50 ], current_value: 53 },
                { id: `a2`, threshold_sigma: 1.5, history_values: [ 40, 42 ], current_value: 38 },
            ],
        }, post )

        expect( mock_evaluate_alert ).toHaveBeenCalledTimes( 2 )
        expect( post ).toHaveBeenCalledTimes( 2 )
        expect( post ).toHaveBeenCalledWith( expect.objectContaining( { alert_id: `a1` } ) )
        expect( post ).toHaveBeenCalledWith( expect.objectContaining( { alert_id: `a2` } ) )
    } )

    it( `skips alerts with missing history_values`, async () => {
        const post = vi.fn()

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ { id: `a1`, threshold_sigma: 2, current_value: 72 } ],
        }, post )

        expect( mock_evaluate_alert ).not.toHaveBeenCalled()
        expect( post ).not.toHaveBeenCalled()
    } )

    it( `skips alerts with null current_value`, async () => {
        const post = vi.fn()

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ { id: `a1`, threshold_sigma: 2, history_values: [ 70, 72 ], current_value: null } ],
        }, post )

        expect( mock_evaluate_alert ).not.toHaveBeenCalled()
        expect( post ).not.toHaveBeenCalled()
    } )

    it( `processes alerts with current_value of 0 (not null)`, async () => {
        const post = vi.fn()
        mock_evaluate_alert.mockReturnValue( { status: `red`, z_score: 3.0, mean: 50, std_dev: 10, current_value: 0 } )

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ { id: `a1`, threshold_sigma: 2, history_values: [ 50, 60 ], current_value: 0 } ],
        }, post )

        expect( mock_evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 2 }, [ 50, 60 ], 0 )
        expect( post ).toHaveBeenCalledTimes( 1 )
    } )

    it( `ignores messages with unknown type`, async () => {
        const post = vi.fn()

        await handle_message( { type: `UNKNOWN`, alerts: [] }, post )

        expect( mock_evaluate_alert ).not.toHaveBeenCalled()
        expect( post ).not.toHaveBeenCalled()
    } )

    it( `attaches checked_at timestamp to results`, async () => {
        const post = vi.fn()
        mock_evaluate_alert.mockReturnValue( { status: `green`, z_score: 0, mean: 70, std_dev: 0, current_value: 70 } )
        const before = Date.now()

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ { id: `a1`, threshold_sigma: 2, history_values: [ 70 ], current_value: 70 } ],
        }, post )

        const result = post.mock.calls[ 0 ][ 0 ].result
        expect( result.checked_at ).toBeGreaterThanOrEqual( before )
        expect( result.checked_at ).toBeLessThanOrEqual( Date.now() )
    } )

    it( `passes threshold_sigma correctly to evaluate_alert`, async () => {
        const post = vi.fn()
        mock_evaluate_alert.mockReturnValue( { status: `orange`, z_score: 1.5, mean: 50, std_dev: 10, current_value: 65 } )

        await handle_message( {
            type: `CHECK_ALERTS`,
            alerts: [ { id: `a1`, threshold_sigma: 3.5, history_values: [ 50, 55 ], current_value: 65 } ],
        }, post )

        expect( mock_evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 3.5 }, [ 50, 55 ], 65 )
    } )

} )
