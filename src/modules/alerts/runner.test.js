import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock all dependencies
vi.mock( `../providers/registry.js`, () => ( {
    get_provider: vi.fn(),
} ) )

vi.mock( `../storage/local_storage.js`, () => ( {
    get_local: vi.fn(),
} ) )

vi.mock( `../storage/indexed_db.js`, () => ( {
    query_metric_range: vi.fn( () => [] ),
    store_metric_points: vi.fn( () => Promise.resolve() ),
    get_latest_metric_point: vi.fn( () => null ),
} ) )

vi.mock( `./evaluate.js`, () => ( {
    evaluate_alert: vi.fn(),
} ) )

vi.mock( `../notifications/index.js`, () => ( {
    send_notification: vi.fn(),
} ) )

vi.mock( `../../stores/settings_store.js`, () => ( {
    use_settings_store: {
        getState: vi.fn( () => ( { notifications_enabled: true } ) ),
    },
} ) )

import { run_alert_check, fetch_alert_data } from './runner.js'
import { get_provider } from '../providers/registry.js'
import { get_local } from '../storage/local_storage.js'
import { query_metric_range, get_latest_metric_point } from '../storage/indexed_db.js'
import { evaluate_alert } from './evaluate.js'
import { send_notification } from '../notifications/index.js'
import { use_settings_store } from '../../stores/settings_store.js'

// Shared test fixtures
const mock_alert = {
    id: `test-alert`,
    provider_id: `oura`,
    metric_id: `hrv`,
    lookback_days: 7,
    threshold_sigma: 2,
    check_time: `09:00`,
}

const mock_provider = {
    id: `oura`,
    name: `Oura Ring`,
    metrics: [ { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms` } ],
    fetch_metric: vi.fn( () => [] ),
    validate_token: vi.fn( () => ( { valid: true } ) ),
}

describe( `run_alert_check`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        get_provider.mockReturnValue( mock_provider )
        get_local.mockReturnValue( { oura: { access_token: `valid_token` } } )
        use_settings_store.getState.mockReturnValue( { notifications_enabled: true } )
    } )

    // Provider / token validation path

    it( `returns grey when provider is not found`, async () => {
        get_provider.mockReturnValue( undefined )
        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when no access token exists`, async () => {
        get_local.mockReturnValue( {} )
        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when token validation returns invalid`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: false } )
        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
    } )

    it( `continues when validate_token throws`, async () => {
        mock_provider.validate_token.mockRejectedValue( new Error( `network error` ) )
        query_metric_range.mockResolvedValue( [
            { value: 50, timestamp: Date.now() },
        ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 50, std_dev: 5, current_value: 50 } )

        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `green` )
    } )

    it( `skips token validation when provider has no validate_token`, async () => {
        const provider_without_validation = { ...mock_provider, validate_token: undefined }
        get_provider.mockReturnValue( provider_without_validation )
        query_metric_range.mockResolvedValue( [
            { value: 50, timestamp: Date.now() },
        ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.3, mean: 50, std_dev: 5, current_value: 50 } )

        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `green` )
    } )

    // Data fetching path

    it( `fetches fresh data when no latest point exists`, async () => {
        get_latest_metric_point.mockResolvedValue( null )
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        mock_provider.fetch_metric.mockResolvedValue( [ { provider_id: `oura`, metric_id: `hrv`, timestamp: Date.now(), value: 42 } ] )
        query_metric_range.mockResolvedValue( [ { value: 42, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 40, std_dev: 5, current_value: 42 } )

        await run_alert_check( mock_alert )
        expect( mock_provider.fetch_metric ).toHaveBeenCalled()
    } )

    it( `skips fetching when latest point is from today`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 42, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 40, std_dev: 5, current_value: 42 } )

        await run_alert_check( mock_alert )
        expect( mock_provider.fetch_metric ).not.toHaveBeenCalled()
    } )

    // Evaluation and notification path

    it( `passes history values and current value to evaluate_alert`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [
            { value: 40, timestamp: Date.now() - 86_400_000 },
            { value: 45, timestamp: Date.now() },
        ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 42.5, std_dev: 2.5, current_value: 45 } )

        await run_alert_check( mock_alert )
        expect( evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 2 }, [ 40, 45 ], 45 )
    } )

    it( `sends notification when status is red and notifications enabled`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 75, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `red`, z_score: 2.5, mean: 50, std_dev: 10, current_value: 75 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).toHaveBeenCalledWith( expect.objectContaining( {
            title: `HRV (rMSSD) Alert`,
            icon: `/assets/logo192.png`,
        } ) )
    } )

    it( `does not send notification when notifications_enabled is false`, async () => {
        use_settings_store.getState.mockReturnValue( { notifications_enabled: false } )
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 75, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `red`, z_score: 2.5, mean: 50, std_dev: 10, current_value: 75 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).not.toHaveBeenCalled()
    } )

    it( `does not send notification when status is green`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 50, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.3, mean: 50, std_dev: 5, current_value: 50 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).not.toHaveBeenCalled()
    } )

    it( `returns evaluation result with checked_at timestamp`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 50, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `green`, z_score: 0.5, mean: 50, std_dev: 5, current_value: 50 } )

        const before = Date.now()
        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `green` )
        expect( result.checked_at ).toBeGreaterThanOrEqual( before )
    } )

    // Current value edge cases

    it( `correctly evaluates when current_value is 0 (not null)`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [
            { value: 50, timestamp: Date.now() - 86_400_000 },
            { value: 40, timestamp: Date.now() - 43_200_000 },
            { value: 0, timestamp: Date.now() },
        ] )
        evaluate_alert.mockReturnValue( { status: `red`, z_score: 3.0, mean: 30, std_dev: 10, current_value: 0 } )

        const result = await run_alert_check( mock_alert )
        // Should pass 0 as current_value — not treat it as null/missing
        expect( evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 2 }, [ 50, 40, 0 ], 0 )
        expect( result.status ).toBe( `red` )
    } )

    it( `returns grey when history is empty (no data in lookback window)`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [] )
        evaluate_alert.mockReturnValue( { status: `grey`, z_score: 0, mean: 0, std_dev: 0, current_value: null } )

        const result = await run_alert_check( mock_alert )
        expect( evaluate_alert ).toHaveBeenCalledWith( { threshold_sigma: 2 }, [], null )
    } )

    it( `notification body includes direction "above" when value > mean`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 75, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `red`, z_score: 2.5, mean: 50, std_dev: 10, current_value: 75 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).toHaveBeenCalledWith(
            expect.objectContaining( {
                body: expect.stringContaining( `above` ),
            } )
        )
    } )

    it( `notification body includes direction "below" when value < mean`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 25, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `red`, z_score: 2.5, mean: 50, std_dev: 10, current_value: 25 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).toHaveBeenCalledWith(
            expect.objectContaining( {
                body: expect.stringContaining( `below` ),
            } )
        )
    } )

    it( `returns grey when providers_data is null`, async () => {
        get_local.mockReturnValue( null )
        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
    } )

    // Error handling

    it( `returns grey when an error occurs during evaluation`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        query_metric_range.mockRejectedValue( new Error( `IndexedDB error` ) )

        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when fetch_metric throws`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( null )
        mock_provider.fetch_metric.mockRejectedValue( new Error( `API 500` ) )

        const result = await run_alert_check( mock_alert )
        expect( result.status ).toBe( `grey` )
        expect( result.checked_at ).toBeDefined()
    } )

    it( `does not send notification for orange status`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 60, timestamp: Date.now() } ] )
        evaluate_alert.mockReturnValue( { status: `orange`, z_score: 1.5, mean: 50, std_dev: 10, current_value: 60 } )

        await run_alert_check( mock_alert )
        expect( send_notification ).not.toHaveBeenCalled()
    } )

} )


describe( `fetch_alert_data`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        get_provider.mockReturnValue( mock_provider )
        get_local.mockReturnValue( { oura: { access_token: `valid_token` } } )
    } )

    it( `returns null when provider is not found`, async () => {
        get_provider.mockReturnValue( undefined )
        const result = await fetch_alert_data( mock_alert )
        expect( result ).toBeNull()
    } )

    it( `returns null when no access token exists`, async () => {
        get_local.mockReturnValue( {} )
        const result = await fetch_alert_data( mock_alert )
        expect( result ).toBeNull()
    } )

    it( `returns null when token validation returns invalid`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: false } )
        const result = await fetch_alert_data( mock_alert )
        expect( result ).toBeNull()
    } )

    it( `returns history_values and current_value on success`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [
            { value: 40, timestamp: Date.now() - 86_400_000 },
            { value: 45, timestamp: Date.now() },
        ] )

        const result = await fetch_alert_data( mock_alert )
        expect( result ).toEqual( { history_values: [ 40, 45 ], current_value: 45 } )
    } )

    it( `returns empty history_values and null current_value when no data`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [] )

        const result = await fetch_alert_data( mock_alert )
        expect( result ).toEqual( { history_values: [], current_value: null } )
    } )

    it( `fetches fresh data when latest point is stale`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() - 2 * 86_400_000 } )
        mock_provider.fetch_metric.mockResolvedValue( [ { provider_id: `oura`, metric_id: `hrv`, timestamp: Date.now(), value: 50 } ] )
        query_metric_range.mockResolvedValue( [ { value: 50, timestamp: Date.now() } ] )

        await fetch_alert_data( mock_alert )
        expect( mock_provider.fetch_metric ).toHaveBeenCalled()
    } )

    it( `skips fetching when latest point is from today`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 50, timestamp: Date.now() } ] )

        await fetch_alert_data( mock_alert )
        expect( mock_provider.fetch_metric ).not.toHaveBeenCalled()
    } )

    it( `continues when validate_token throws (network error)`, async () => {
        mock_provider.validate_token.mockRejectedValue( new Error( `network error` ) )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 50, timestamp: Date.now() } ] )

        const result = await fetch_alert_data( mock_alert )
        expect( result ).not.toBeNull()
        expect( result.history_values ).toEqual( [ 50 ] )
    } )

    it( `skips token validation when provider has no validate_token`, async () => {
        get_provider.mockReturnValue( { ...mock_provider, validate_token: undefined } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [ { value: 42, timestamp: Date.now() } ] )

        const result = await fetch_alert_data( mock_alert )
        expect( result ).toEqual( { history_values: [ 42 ], current_value: 42 } )
    } )

    it( `returns null when providers_data is null`, async () => {
        get_local.mockReturnValue( null )
        const result = await fetch_alert_data( mock_alert )
        expect( result ).toBeNull()
    } )

    it( `handles current_value of 0 (not null)`, async () => {
        mock_provider.validate_token.mockResolvedValue( { valid: true } )
        get_latest_metric_point.mockResolvedValue( { timestamp: Date.now() } )
        query_metric_range.mockResolvedValue( [
            { value: 50, timestamp: Date.now() - 86_400_000 },
            { value: 0, timestamp: Date.now() },
        ] )

        const result = await fetch_alert_data( mock_alert )
        expect( result.current_value ).toBe( 0 )
        expect( result.history_values ).toEqual( [ 50, 0 ] )
    } )

} )
