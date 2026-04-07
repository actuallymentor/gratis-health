import { describe, it, expect, vi } from 'vitest'
import { fetch_metric } from './fetch_metric.js'

// Mock the API functions
vi.mock( `./api.js`, () => ( {
    fetch_heart_rate: vi.fn().mockResolvedValue( [
        { timestamp: 1000, value: 72 },
    ] ),
    fetch_daily_sleep: vi.fn().mockResolvedValue( {
        sleep_scores: [ { timestamp: 2000, value: 85 } ],
        resting_hrs: [ { timestamp: 2000, value: 58 } ],
    } ),
    fetch_sleep_periods: vi.fn().mockResolvedValue( [
        { timestamp: 3000, value: 45 },
    ] ),
    fetch_daily_readiness: vi.fn().mockResolvedValue( {
        readiness_scores: [ { timestamp: 4000, value: 78 } ],
        temp_deviations: [ { timestamp: 4000, value: 0.3 } ],
    } ),
    fetch_daily_spo2: vi.fn().mockResolvedValue( [
        { timestamp: 5000, value: 97 },
    ] ),
} ) )

describe( `fetch_metric`, () => {

    const base_params = {
        start_date: `2026-01-01`,
        end_date: `2026-01-07`,
        access_token: `test_token`,
    }

    it( `routes heart_rate to fetch_heart_rate`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `heart_rate` } )
        expect( result ).toHaveLength( 1 )
        expect( result[ 0 ] ).toEqual( {
            provider_id: `oura`,
            metric_id: `heart_rate`,
            timestamp: 1000,
            value: 72,
        } )
    } )

    it( `routes hrv to fetch_sleep_periods`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `hrv` } )
        expect( result[ 0 ].metric_id ).toBe( `hrv` )
        expect( result[ 0 ].value ).toBe( 45 )
    } )

    it( `routes sleep_score to fetch_daily_sleep`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `sleep_score` } )
        expect( result[ 0 ].metric_id ).toBe( `sleep_score` )
        expect( result[ 0 ].value ).toBe( 85 )
    } )

    it( `routes resting_hr to fetch_daily_sleep`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `resting_hr` } )
        expect( result[ 0 ].metric_id ).toBe( `resting_hr` )
        expect( result[ 0 ].value ).toBe( 58 )
    } )

    it( `routes readiness to fetch_daily_readiness`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `readiness` } )
        expect( result[ 0 ].metric_id ).toBe( `readiness` )
        expect( result[ 0 ].value ).toBe( 78 )
    } )

    it( `routes body_temp_dev to fetch_daily_readiness`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `body_temp_dev` } )
        expect( result[ 0 ].metric_id ).toBe( `body_temp_dev` )
        expect( result[ 0 ].value ).toBe( 0.3 )
    } )

    it( `routes spo2 to fetch_daily_spo2`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `spo2` } )
        expect( result[ 0 ].metric_id ).toBe( `spo2` )
        expect( result[ 0 ].value ).toBe( 97 )
    } )

    it( `returns empty array for unknown metric`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `unknown` } )
        expect( result ).toEqual( [] )
    } )

    it( `normalizes all results with provider_id and metric_id`, async () => {
        const result = await fetch_metric( { ...base_params, metric_id: `heart_rate` } )
        result.forEach( point => {
            expect( point ).toHaveProperty( `provider_id`, `oura` )
            expect( point ).toHaveProperty( `metric_id`, `heart_rate` )
            expect( point ).toHaveProperty( `timestamp` )
            expect( point ).toHaveProperty( `value` )
        } )
    } )

} )
