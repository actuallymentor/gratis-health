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
            update_setting: mock_update_setting,
        } ) ),
    },
} ) )

const mock_get_due_alerts = vi.fn( () => [] )

vi.mock( `../modules/alerts/scheduler.js`, () => ( {
    get_due_alerts: ( ...args ) => mock_get_due_alerts( ...args ),
} ) )

const mock_run_alert_check = vi.fn( async () => ( {
    status: `green`,
    z_score: 0.5,
    mean: 70,
    std_dev: 5,
    current_value: 72,
    checked_at: Date.now(),
} ) )

vi.mock( `../modules/alerts/runner.js`, () => ( {
    run_alert_check: ( ...args ) => mock_run_alert_check( ...args ),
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

import { use_alert_scheduler } from './use_alert_scheduler.js'


describe( `use_alert_scheduler`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        vi.useFakeTimers()
        mock_get_due_alerts.mockReturnValue( [] )
    } )

    afterEach( () => {
        vi.useRealTimers()
    } )


    it( `sets up an interval on mount`, () => {
        const set_interval_spy = vi.spyOn( global, `setInterval` )
        renderHook( () => use_alert_scheduler() )
        expect( set_interval_spy ).toHaveBeenCalledWith( expect.any( Function ), 60_000 )
    } )

    it( `clears interval on unmount`, () => {
        const clear_interval_spy = vi.spyOn( global, `clearInterval` )
        const { unmount } = renderHook( () => use_alert_scheduler() )
        unmount()
        expect( clear_interval_spy ).toHaveBeenCalled()
    } )

    it( `does nothing when no alerts are due`, async () => {
        mock_get_due_alerts.mockReturnValue( [] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        // Advance past the immediate check_alerts call
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 ) 
        } )
        expect( mock_run_alert_check ).not.toHaveBeenCalled()
    } )

    it( `runs alert check for each due alert`, async () => {
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 ) 
        } )
        expect( mock_run_alert_check ).toHaveBeenCalledWith( mock_alert )
    } )

    it( `calls set_evaluation with result`, async () => {
        const result = { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72, checked_at: Date.now() }
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        mock_run_alert_check.mockResolvedValue( result )
        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 ) 
        } )
        expect( mock_set_evaluation ).toHaveBeenCalledWith( `a1`, result )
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
        const red_result = { status: `red`, z_score: 2.5, mean: 70, std_dev: 5, current_value: 82, checked_at: Date.now() }
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        mock_run_alert_check.mockResolvedValue( red_result )

        Object.defineProperty( document, `visibilityState`, { value: `visible`, writable: true } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 ) 
        } )

        expect( mock_toast_error ).toHaveBeenCalledWith(
            expect.stringContaining( `Heart Rate Alert` ),
            expect.objectContaining( { duration: 8000 } )
        )
    } )

    it( `does not show toast for green alerts`, async () => {
        const green_result = { status: `green`, z_score: 0.5, mean: 70, std_dev: 5, current_value: 72, checked_at: Date.now() }
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        mock_run_alert_check.mockResolvedValue( green_result )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 ) 
        } )

        expect( mock_toast_error ).not.toHaveBeenCalled()
    } )

    it( `does not show toast when page is hidden`, async () => {
        const red_result = { status: `red`, z_score: 2.5, mean: 70, std_dev: 5, current_value: 82, checked_at: Date.now() }
        mock_get_due_alerts.mockReturnValue( [ mock_alert ] )
        mock_run_alert_check.mockResolvedValue( red_result )

        Object.defineProperty( document, `visibilityState`, { value: `hidden`, writable: true } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        expect( mock_toast_error ).not.toHaveBeenCalled()
    } )

    // Multiple alerts and error recovery

    it( `toasts each red alert when multiple are due`, async () => {
        const alert_2 = { ...mock_alert, id: `a2`, metric_id: `heart_rate` }
        const red_result = { status: `red`, z_score: 2.5, mean: 70, std_dev: 5, current_value: 82, checked_at: Date.now() }
        mock_get_due_alerts.mockReturnValue( [ mock_alert, alert_2 ] )
        mock_run_alert_check.mockResolvedValue( red_result )

        Object.defineProperty( document, `visibilityState`, { value: `visible`, writable: true } )

        await act( async () => {
            renderHook( () => use_alert_scheduler() )
        } )
        await act( async () => {
            await vi.advanceTimersByTimeAsync( 100 )
        } )

        // Both alerts should produce a toast
        expect( mock_toast_error ).toHaveBeenCalledTimes( 2 )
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

        expect( mock_run_alert_check ).not.toHaveBeenCalled()
    } )

    it( `registers a 60-second repeating interval`, () => {
        const set_interval_spy = vi.spyOn( global, `setInterval` )
        renderHook( () => use_alert_scheduler() )
        expect( set_interval_spy ).toHaveBeenCalledWith( expect.any( Function ), 60_000 )
        set_interval_spy.mockRestore()
    } )

} )
