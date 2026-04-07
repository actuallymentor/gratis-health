import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
    oura_fetch,
    fetch_heart_rate,
    fetch_daily_sleep,
    fetch_sleep_periods,
    fetch_daily_readiness,
    fetch_daily_spo2,
} from './api.js'

describe( `oura api`, () => {

    const original_fetch = global.fetch

    beforeEach( () => {
        global.fetch = vi.fn()
    } )

    afterEach( () => {
        global.fetch = original_fetch
    } )

    // Helper to mock a successful JSON response
    const mock_response = ( data, next_token = null ) =>
        ( { ok: true, json: () => Promise.resolve( { data, next_token } ) } )

    describe( `oura_fetch`, () => {

        it( `sends Authorization bearer header`, async () => {
            global.fetch.mockResolvedValue( mock_response( [] ) )
            await oura_fetch( { endpoint: `/v2/test`, access_token: `my_token` } )
            expect( global.fetch ).toHaveBeenCalledWith(
                expect.any( String ),
                { headers: { Authorization: `Bearer my_token` } }
            )
        } )

        it( `appends query params to URL`, async () => {
            global.fetch.mockResolvedValue( mock_response( [] ) )
            await oura_fetch( { endpoint: `/v2/test`, query: { start_date: `2024-01-01` }, access_token: `t` } )
            const [ called_url ] = global.fetch.mock.calls[ 0 ]
            expect( called_url ).toContain( `start_date=2024-01-01` )
        } )

        it( `returns data array from single-page response`, async () => {
            global.fetch.mockResolvedValue( mock_response( [ { id: 1 }, { id: 2 } ] ) )
            const result = await oura_fetch( { endpoint: `/v2/test`, access_token: `t` } )
            expect( result ).toEqual( [ { id: 1 }, { id: 2 } ] )
        } )

        it( `paginates and concatenates data across pages`, async () => {
            global.fetch
                .mockResolvedValueOnce( mock_response( [ { id: 1 } ], `page2` ) )
                .mockResolvedValueOnce( mock_response( [ { id: 2 } ] ) )

            const result = await oura_fetch( { endpoint: `/v2/test`, access_token: `t` } )
            expect( result ).toEqual( [ { id: 1 }, { id: 2 } ] )
            expect( global.fetch ).toHaveBeenCalledTimes( 2 )
        } )

        it( `throws on 401 response`, async () => {
            global.fetch.mockResolvedValue( { ok: false, status: 401, statusText: `Unauthorized` } )
            await expect( oura_fetch( { endpoint: `/v2/test`, access_token: `t` } ) )
                .rejects.toThrow( `expired or invalid` )
        } )

        it( `throws on 429 response`, async () => {
            global.fetch.mockResolvedValue( { ok: false, status: 429, statusText: `Too Many Requests` } )
            await expect( oura_fetch( { endpoint: `/v2/test`, access_token: `t` } ) )
                .rejects.toThrow( `rate limit` )
        } )

        it( `throws on other non-ok responses`, async () => {
            global.fetch.mockResolvedValue( { ok: false, status: 500, statusText: `Internal Server Error` } )
            await expect( oura_fetch( { endpoint: `/v2/test`, access_token: `t` } ) )
                .rejects.toThrow( `500` )
        } )

    } )

    describe( `fetch_heart_rate`, () => {

        it( `calls heartrate endpoint with datetime params and maps bpm`, async () => {
            global.fetch.mockResolvedValue( mock_response( [
                { timestamp: `2024-01-15T10:00:00+00:00`, bpm: 72 },
                { timestamp: `2024-01-15T10:05:00+00:00`, bpm: 68 },
            ] ) )

            const result = await fetch_heart_rate( { start_date: `2024-01-15`, end_date: `2024-01-15`, access_token: `t` } )

            const [ called_url ] = global.fetch.mock.calls[ 0 ]
            expect( called_url ).toContain( `/v2/usercollection/heartrate` )
            expect( called_url ).toContain( `start_datetime` )
            expect( result ).toHaveLength( 2 )
            expect( result[ 0 ] ).toEqual( { timestamp: expect.any( Number ), value: 72 } )
        } )

    } )

    describe( `fetch_daily_sleep`, () => {

        it( `returns sleep_scores and resting_hrs from daily sleep data`, async () => {
            global.fetch.mockResolvedValue( mock_response( [
                { day: `2024-01-15`, score: 85, average_heart_rate: 55 },
                { day: `2024-01-16`, score: null, average_heart_rate: 58 },
            ] ) )

            const result = await fetch_daily_sleep( { start_date: `2024-01-15`, end_date: `2024-01-16`, access_token: `t` } )
            expect( result.sleep_scores ).toHaveLength( 1 ) // score=null filtered out
            expect( result.sleep_scores[ 0 ].value ).toBe( 85 )
            expect( result.resting_hrs ).toHaveLength( 2 )
            expect( result.resting_hrs[ 0 ].value ).toBe( 55 )
        } )

    } )

    describe( `fetch_sleep_periods`, () => {

        it( `extracts average_hrv from sleep periods and filters nulls`, async () => {
            global.fetch.mockResolvedValue( mock_response( [
                { day: `2024-01-15`, average_hrv: 42 },
                { day: `2024-01-16`, average_hrv: null },
                { day: `2024-01-17`, average_hrv: 38 },
            ] ) )

            const result = await fetch_sleep_periods( { start_date: `2024-01-15`, end_date: `2024-01-17`, access_token: `t` } )
            expect( result ).toHaveLength( 2 )
            expect( result[ 0 ].value ).toBe( 42 )
            expect( result[ 1 ].value ).toBe( 38 )
        } )

    } )

    describe( `fetch_daily_readiness`, () => {

        it( `returns readiness_scores and temp_deviations`, async () => {
            global.fetch.mockResolvedValue( mock_response( [
                { day: `2024-01-15`, score: 78, temperature_deviation: 0.2 },
                { day: `2024-01-16`, score: 82, temperature_deviation: null },
            ] ) )

            const result = await fetch_daily_readiness( { start_date: `2024-01-15`, end_date: `2024-01-16`, access_token: `t` } )
            expect( result.readiness_scores ).toHaveLength( 2 )
            expect( result.readiness_scores[ 0 ].value ).toBe( 78 )
            expect( result.temp_deviations ).toHaveLength( 1 ) // null filtered
            expect( result.temp_deviations[ 0 ].value ).toBe( 0.2 )
        } )

    } )

    describe( `fetch_daily_spo2`, () => {

        it( `maps spo2_percentage.average correctly`, async () => {
            global.fetch.mockResolvedValue( mock_response( [
                { day: `2024-01-15`, spo2_percentage: { average: 97.5 } },
                { day: `2024-01-16`, spo2_percentage: { average: null } },
                { day: `2024-01-17`, spo2_percentage: null },
            ] ) )

            const result = await fetch_daily_spo2( { start_date: `2024-01-15`, end_date: `2024-01-17`, access_token: `t` } )
            expect( result ).toHaveLength( 1 ) // nulls filtered
            expect( result[ 0 ].value ).toBe( 97.5 )
        } )

    } )

} )
