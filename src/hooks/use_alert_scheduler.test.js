import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// Mock dependencies
const mock_set_evaluation = vi.fn()
const mock_update_setting = vi.fn()

const mock_alert = {
    id: `a1`,
    provider_id: `oura`,
    metric_id: `heart_rate`,
    threshold_sigma: 2,
    lookback_days: 7,
    check_time: `09:00`,
    enabled: true,
}

vi.mock( `../stores/alert_store.js`, () => ( {
    use_alert_store: {
        getState: vi.fn( () => ( {
            alerts: [ mock_alert ],
            evaluations: {},
            set_evaluation: mock_set_evaluation,
        } ) ),
    },
} ) )

vi.mock( `../stores/settings_store.js`, () => ( {
    use_settings_store: {
        getState: vi.fn( () => ( {
            notifications_enabled: true,
            update_setting: mock_update_setting,
        } ) ),
    },
} ) )

const mock_get_due_alerts = vi.fn( () => [] )

vi.mock( `../modules/alerts/scheduler.js`, () => ( {
    get_due_alerts: ( ...args ) => mock_get_due_alerts( ...args ),
} ) )

const mock_fetch_alert_data = vi.fn( async () => ( {
    history_values: [ 68, 70, 72, 69, 71 ],
    current_value: 72,
} ) )

vi.mock( `../modules/alerts/runner.js`, () => ( {
    fetch_alert_data: ( ...args ) => mock_fetch_alert_data( ...args ),
} ) )

vi.mock( `../modules/notifications/index.js`, () => ( {
    send_notification: vi.fn(),
} ) )

vi.mock( `../modules/providers/registry.js`, () => ( {
    get_all_metrics: vi.fn( () => [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm`, provider_id: `oura` },
    ] ),
} ) )

const mock_toast_error = vi.fn()

vi.mock( `react-hot-toast`, () => ( {
    default: { error: ( ...args ) => mock_toast_error( ...args ) },
} ) )

vi.mock( `mentie`, () => ( {
    log: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
} ) )

// Mock Web Worker — stores message handler, simulates evaluate_alert on postMessage
let mock_worker_instance = null
const mock_worker_terminate = vi.fn()

class MockWorker {
    constructor() {
        this.handlers = {}
        mock_worker_instance = this
    }
    addEventListener( type, handler ) {
        this.handlers[ type ] = handler
    }
    postMessage( data ) {
        // Simulate worker evaluating each alert and posting results back
        if( data.type === `CHECK_ALERTS` ) {
            for( const alert of data.alerts ) {
                const values = alert.history_values
                const mean = values.reduce( ( s, v ) => s + v, 0 ) / values.length
                const std_dev = Math.sqrt( values.reduce( ( s, v ) => s + ( v - mean ) ** 2, 0 ) / values.length )
                const z_score = std_dev === 0 ? 0 : Math.abs( alert.current_value - mean ) / std_dev

                let status = `green`
                if( z_score >= alert.threshold_sigma ) status = `red`
                else if( z_score >= 1.0 ) status = `orange`

                this.handlers.message?.( { data: {
                    type: `ALERT_RESULT`,
                    alert_id: alert.id,
                    result: { status, z_score, mean, std_dev, current_value: alert.current_value, checked_at: Date.now() },
                } } )
            }
        }
    }
    terminate() { mock_worker_terminate() }
}

// Patch global Worker constructor
globalThis.Worker = MockWorker

// Patch import.meta.url for the Worker URL constructor
globalThis.URL = class extends URL {
    constructor( ...args ) { super( ...args ) }
}

import { use_alert_scheduler } from './use_alert_scheduler.js'


describe( `use_alert_scheduler`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        vi.useFakeTimers()
        mock_get_due_alerts.mockReturnValue( [] )
        mock_worker_instance = null
    } )

    afterEach( () => {
        vi.useRealTimers()
    } )


    it( `sets up an interval on mount`, () => {
        const set_interval_spy = vi.spyOn( global, `setInterval` )
        renderHook( () => use_alert_scheduler() )
        expect( set_interval_spy ).toHaveBeenCalledWith( expect.any( Function ), 60_000 )
    } )

    it( `clears interval and terminates worker on unmount`, () => {
        const clear_interval_spy = vi.spyOn( global, `clearInterval` )
        const { unmount } = renderHook( () => use_alert_scheduler() )
        unmount()
        expect( clear_interval_spy ).toHaveBeenCalled()
        expect( mock_worker_terminate ).toHaveBeenCalled()
    } )

    it( `does nothing when no alerts are due`, async () => {
        mock_get_due_alerts.mockReturnValue( [] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )
        expect( mock_fetch_alert_data ).not.toHaveBeenCalled()
    } )

    it( `fetches data and posts to worker for each due alert`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )
        expect( mock_fetch_alert_data ).toHaveBeenCalledWith( mock_alert )
    } )

    it( `calls set_evaluation when worker returns result`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        // Worker posts result synchronously in mock, so set_evaluation should be called
        expect( mock_set_evaluation ).toHaveBeenCalledWith( `a1`, expect.objectContaining( {
            status: expect.any( String ),
            z_score: expect.any( Number ),
            mean: expect.any( Number ),
            current_value: 72,
        } ) )
    } )

    it( `updates last_background_check after checking due alerts`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )
        expect( mock_update_setting ).toHaveBeenCalledWith( `last_background_check`, expect.any( Number ) )
    } )

    it( `does not update last_background_check when no alerts are due`, async () => {
        mock_get_due_alerts.mockReturnValue( [] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )
        expect( mock_update_setting ).not.toHaveBeenCalled()
    } )

    it( `shows toast for red alerts when page is visible`, async () => {
        // Return data that will cause a red alert — varied history so std_dev > 0
        mock_fetch_alert_data.mockResolvedValue( {
            history_values: [ 60, 65, 70, 75, 80 ],
            current_value: 110,
        } )
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )

        Object.defineProperty( document, `visibilityState`, { value: `visible`, writable: true } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        // The mock worker will evaluate and find z >= 2 (threshold_sigma), triggering red
        expect( mock_toast_error ).toHaveBeenCalledWith(
            expect.stringContaining( `Heart Rate Alert` ),
            expect.objectContaining( { duration: 8000 } )
        )
    } )

    it( `does not show toast for green alerts`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        // Default mock data produces green (z < 1)
        mock_fetch_alert_data.mockResolvedValue( {
            history_values: [ 68, 70, 72, 69, 71 ],
            current_value: 70,
        } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        expect( mock_toast_error ).not.toHaveBeenCalled()
    } )

    it( `does not show toast when page is hidden`, async () => {
        mock_fetch_alert_data.mockResolvedValue( {
            history_values: [ 60, 65, 70, 75, 80 ],
            current_value: 110,
        } )
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )

        Object.defineProperty( document, `visibilityState`, { value: `hidden`, writable: true } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        expect( mock_toast_error ).not.toHaveBeenCalled()
    } )

    it( `stores grey result when fetch_alert_data returns null`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        mock_fetch_alert_data.mockResolvedValue( null )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        expect( mock_set_evaluation ).toHaveBeenCalledWith( `a1`, expect.objectContaining( {
            status: `grey`,
            current_value: null,
        } ) )
    } )

    it( `skips disabled alerts (filtered before get_due_alerts)`, async () => {
        const disabled_alert = { ...mock_alert, enabled: false }
        const { use_alert_store } = await import( `../stores/alert_store.js` )
        use_alert_store.getState.mockReturnValue( {
            alerts: [ disabled_alert ],
            evaluations: {},
            set_evaluation: mock_set_evaluation,
        } )
        mock_get_due_alerts.mockReturnValue( [] )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        expect( mock_fetch_alert_data ).not.toHaveBeenCalled()
    } )

    it( `registers a 60-second repeating interval`, () => {
        const set_interval_spy = vi.spyOn( global, `setInterval` )
        renderHook( () => use_alert_scheduler() )
        expect( set_interval_spy ).toHaveBeenCalledWith( expect.any( Function ), 60_000 )
        set_interval_spy.mockRestore()
    } )

} )
