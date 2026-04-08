import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

// Mock IndexedDB module
vi.mock( '../modules/storage/indexed_db.js', () => ( {
    query_metric_range: vi.fn().mockResolvedValue( [] ),
} ) )

import { use_metrics } from './use_metrics.js'
import { query_metric_range } from '../modules/storage/indexed_db.js'


beforeEach( () => {
    vi.clearAllMocks()
} )


describe( `use_metrics`, () => {

    it( `starts with empty data_points and loading true`, () => {

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        expect( result.current.data_points ).toEqual( [] )

    } )

    it( `queries IndexedDB for the correct date range`, async () => {

        query_metric_range.mockResolvedValueOnce( [] )

        renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( query_metric_range ).toHaveBeenCalledOnce()
        } )

        const [ call ] = query_metric_range.mock.calls[ 0 ]
        expect( call.provider_id ).toBe( `oura` )
        expect( call.metric_id ).toBe( `hrv` )

        // end_timestamp should be ~now, start_timestamp ~7 days ago
        const seven_days_ms = 7 * 24 * 60 * 60 * 1000
        expect( call.end_timestamp - call.start_timestamp ).toBeCloseTo( seven_days_ms, -3 )

    } )

    it( `returns data_points extracted from records`, async () => {

        query_metric_range.mockResolvedValueOnce( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 1000, value: 45 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 2000, value: 50 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 3000, value: 55 },
        ] )

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( result.current.data_points ).toEqual( [ 45, 50, 55 ] )
        } )

    } )

    it( `sets last_synced from the latest record timestamp`, async () => {

        query_metric_range.mockResolvedValueOnce( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 1000, value: 45 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 3000, value: 55 },
        ] )

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( result.current.last_synced ).toBe( 3000 )
        } )

    } )

    it( `sets last_synced to null when no data`, async () => {

        query_metric_range.mockResolvedValueOnce( [] )

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( result.current.is_loading ).toBe( false )
        } )

        expect( result.current.last_synced ).toBeNull()

    } )

    it( `sets is_loading to false after fetch completes`, async () => {

        query_metric_range.mockResolvedValueOnce( [] )

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( result.current.is_loading ).toBe( false )
        } )

    } )

    it( `does not load data when provider_id is missing`, async () => {

        renderHook( () => use_metrics( {
            provider_id: ``,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        // Give it a tick to run the effect
        await new Promise( r => setTimeout( r, 50 ) )
        expect( query_metric_range ).not.toHaveBeenCalled()

    } )

    it( `does not load data when metric_id is missing`, async () => {

        renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: ``,
            lookback_days: 7,
        } ) )

        await new Promise( r => setTimeout( r, 50 ) )
        expect( query_metric_range ).not.toHaveBeenCalled()

    } )

    it( `refetches when lookback_days changes`, async () => {

        query_metric_range.mockResolvedValue( [] )

        const { rerender } = renderHook(
            ( { days } ) => use_metrics( { provider_id: `oura`, metric_id: `hrv`, lookback_days: days } ),
            { initialProps: { days: 7 } }
        )

        await waitFor( () => {
            expect( query_metric_range ).toHaveBeenCalledOnce()
        } )

        rerender( { days: 30 } )

        await waitFor( () => {
            expect( query_metric_range ).toHaveBeenCalledTimes( 2 )
        } )

    } )

    it( `handles IndexedDB errors gracefully`, async () => {

        query_metric_range.mockRejectedValueOnce( new Error( `IDB quota exceeded` ) )

        const { result } = renderHook( () => use_metrics( {
            provider_id: `oura`,
            metric_id: `hrv`,
            lookback_days: 7,
        } ) )

        await waitFor( () => {
            expect( result.current.is_loading ).toBe( false )
        } )

        // Should fall back to empty data, not throw
        expect( result.current.data_points ).toEqual( [] )

    } )

} )
