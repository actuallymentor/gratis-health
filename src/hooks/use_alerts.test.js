import { describe, it, expect, beforeEach, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { use_alerts } from './use_alerts.js'
import { use_alert_store } from '../stores/alert_store.js'

vi.mock( `../modules/storage/indexed_db.js`, () => ( {
    save_alerts_to_idb: vi.fn().mockResolvedValue(),
    load_evaluations_from_idb: vi.fn().mockResolvedValue( [] ),
    save_evaluation_to_idb: vi.fn().mockResolvedValue(),
} ) )


beforeEach( () => {
    use_alert_store.setState( { alerts: [], evaluations: {} } )
} )


describe( `use_alerts`, () => {

    it( `returns all expected store fields`, () => {

        const { result } = renderHook( () => use_alerts() )

        expect( result.current ).toHaveProperty( `alerts` )
        expect( result.current ).toHaveProperty( `evaluations` )
        expect( result.current ).toHaveProperty( `load_alerts` )
        expect( result.current ).toHaveProperty( `add_alert` )
        expect( result.current ).toHaveProperty( `remove_alert` )
        expect( result.current ).toHaveProperty( `toggle_alert` )
        expect( result.current ).toHaveProperty( `update_alert` )
        expect( result.current ).toHaveProperty( `set_evaluation` )
        expect( result.current ).toHaveProperty( `merge_evaluations` )

    } )

    it( `returns empty alerts and evaluations by default`, () => {

        const { result } = renderHook( () => use_alerts() )

        expect( result.current.alerts ).toEqual( [] )
        expect( result.current.evaluations ).toEqual( {} )

    } )

    it( `reflects alerts added through the store`, () => {

        const { result } = renderHook( () => use_alerts() )

        act( () => {
            result.current.add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 30,
                check_time: `09:00`,
            } )
        } )

        expect( result.current.alerts ).toHaveLength( 1 )
        expect( result.current.alerts[ 0 ].metric_id ).toBe( `hrv` )
        expect( result.current.alerts[ 0 ].enabled ).toBe( true )

    } )

    it( `reflects evaluations set through the store`, () => {

        const { result } = renderHook( () => use_alerts() )

        // Add an alert first
        let alert_id
        act( () => {
            const alert = result.current.add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 30,
                check_time: `09:00`,
            } )
            alert_id = alert.id
        } )

        // Set an evaluation
        act( () => {
            result.current.set_evaluation( alert_id, {
                status: `green`,
                z_score: 0.5,
                mean: 50,
                std_dev: 10,
                current_value: 55,
                checked_at: Date.now(),
            } )
        } )

        expect( result.current.evaluations[ alert_id ] ).toBeDefined()
        expect( result.current.evaluations[ alert_id ].status ).toBe( `green` )

    } )

    it( `reflects alert removal through the store`, () => {

        const { result } = renderHook( () => use_alerts() )

        let alert_id
        act( () => {
            const alert = result.current.add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )
            alert_id = alert.id
        } )

        expect( result.current.alerts ).toHaveLength( 1 )

        act( () => {
            result.current.remove_alert( alert_id )
        } )

        expect( result.current.alerts ).toHaveLength( 0 )

    } )

    it( `reflects alert toggle through the store`, () => {

        const { result } = renderHook( () => use_alerts() )

        let alert_id
        act( () => {
            const alert = result.current.add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )
            alert_id = alert.id
        } )

        expect( result.current.alerts[ 0 ].enabled ).toBe( true )

        act( () => {
            result.current.toggle_alert( alert_id )
        } )

        expect( result.current.alerts[ 0 ].enabled ).toBe( false )

    } )

    it( `reflects alert update through the store`, () => {

        const { result } = renderHook( () => use_alerts() )

        let alert_id
        act( () => {
            const alert = result.current.add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )
            alert_id = alert.id
        } )

        act( () => {
            result.current.update_alert( alert_id, { threshold_sigma: 3, check_time: `14:00` } )
        } )

        expect( result.current.alerts[ 0 ].threshold_sigma ).toBe( 3 )
        expect( result.current.alerts[ 0 ].check_time ).toBe( `14:00` )

    } )

    it( `merges incoming evaluations keeping newer checked_at`, () => {

        const { result } = renderHook( () => use_alerts() )
        const now = Date.now()

        // Seed an existing evaluation
        act( () => {
            result.current.set_evaluation( `a1`, {
                status: `green`,
                z_score: 0.5,
                mean: 50,
                std_dev: 10,
                current_value: 55,
                checked_at: now - 1000,
            } )
        } )

        // Merge a newer one
        act( () => {
            result.current.merge_evaluations( {
                a1: {
                    status: `red`,
                    z_score: 2.5,
                    mean: 50,
                    std_dev: 10,
                    current_value: 75,
                    checked_at: now,
                },
            } )
        } )

        expect( result.current.evaluations.a1.status ).toBe( `red` )
        expect( result.current.evaluations.a1.checked_at ).toBe( now )

    } )

} )
