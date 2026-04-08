import { describe, it, expect, beforeEach } from 'vitest'
import { use_alert_store } from './alert_store.js'
import { get_local } from '../modules/storage/local_storage.js'

describe( `alert_store`, () => {

    beforeEach( () => {
        localStorage.clear()
        // Reset the store to initial state
        use_alert_store.setState( { alerts: [], evaluations: {} } )
    } )

    describe( `load_alerts`, () => {

        it( `loads empty array when no stored alerts`, async () => {
            await use_alert_store.getState().load_alerts()
            expect( use_alert_store.getState().alerts ).toEqual( [] )
        } )

        it( `loads alerts and evaluations from localStorage`, async () => {
            const stored_alerts = [ { id: `a1`, metric_id: `hrv`, enabled: true } ]
            const stored_evals = { a1: { status: `green`, z_score: 0.5 } }
            localStorage.setItem( `ghm_alerts`, JSON.stringify( stored_alerts ) )
            localStorage.setItem( `ghm_evaluations`, JSON.stringify( stored_evals ) )

            await use_alert_store.getState().load_alerts()
            expect( use_alert_store.getState().alerts ).toEqual( stored_alerts )
            expect( use_alert_store.getState().evaluations ).toEqual( stored_evals )
        } )

        it( `handles corrupted alerts JSON gracefully`, async () => {
            localStorage.setItem( `ghm_alerts`, `{invalid json` )
            // get_local returns null for invalid JSON — store falls back to []
            await use_alert_store.getState().load_alerts()
            expect( use_alert_store.getState().alerts ).toEqual( [] )
        } )

        it( `handles corrupted evaluations JSON gracefully`, async () => {
            const stored_alerts = [ { id: `a1`, metric_id: `hrv` } ]
            localStorage.setItem( `ghm_alerts`, JSON.stringify( stored_alerts ) )
            localStorage.setItem( `ghm_evaluations`, `not-json` )

            await use_alert_store.getState().load_alerts()
            expect( use_alert_store.getState().alerts ).toEqual( stored_alerts )
            // Evaluations should fall back to empty object
            expect( use_alert_store.getState().evaluations ).toEqual( {} )
        } )

        it( `loads empty evaluations when evaluations key is missing`, async () => {
            const stored_alerts = [ { id: `a1`, metric_id: `hrv` } ]
            localStorage.setItem( `ghm_alerts`, JSON.stringify( stored_alerts ) )
            // No evaluations key in localStorage

            await use_alert_store.getState().load_alerts()
            expect( use_alert_store.getState().evaluations ).toEqual( {} )
        } )

    } )

    describe( `add_alert`, () => {

        it( `creates an alert with generated id and timestamp`, () => {
            const alert = use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            expect( alert.id ).toBeDefined()
            expect( alert.created_at ).toBeDefined()
            expect( alert.enabled ).toBe( true )
            expect( alert.provider_id ).toBe( `oura` )
        } )

        it( `adds to the alerts array`, () => {
            use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            expect( use_alert_store.getState().alerts ).toHaveLength( 1 )
        } )

        it( `persists to localStorage`, () => {
            use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            const stored = get_local( `alerts` )
            expect( stored ).toHaveLength( 1 )
        } )

    } )

    describe( `remove_alert`, () => {

        it( `removes an alert by id`, () => {
            const alert = use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            use_alert_store.getState().remove_alert( alert.id )
            expect( use_alert_store.getState().alerts ).toHaveLength( 0 )
        } )

        it( `removes the associated evaluation`, () => {
            const alert = use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            use_alert_store.getState().set_evaluation( alert.id, { status: `green` } )
            use_alert_store.getState().remove_alert( alert.id )
            expect( use_alert_store.getState().evaluations[ alert.id ] ).toBeUndefined()
        } )

    } )

    describe( `toggle_alert`, () => {

        it( `toggles enabled state`, () => {
            const alert = use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            expect( use_alert_store.getState().alerts[ 0 ].enabled ).toBe( true )
            use_alert_store.getState().toggle_alert( alert.id )
            expect( use_alert_store.getState().alerts[ 0 ].enabled ).toBe( false )
            use_alert_store.getState().toggle_alert( alert.id )
            expect( use_alert_store.getState().alerts[ 0 ].enabled ).toBe( true )
        } )

    } )

    describe( `remove_alert (edge cases)`, () => {

        it( `is a no-op when removing a non-existent alert id`, () => {
            use_alert_store.getState().add_alert( { provider_id: `oura`, metric_id: `hrv`, threshold_sigma: 2, lookback_days: 7, check_time: `09:00` } )
            use_alert_store.getState().remove_alert( `nonexistent` )
            expect( use_alert_store.getState().alerts ).toHaveLength( 1 )
        } )

    } )

    describe( `update_alert`, () => {

        it( `updates specific fields of an alert`, () => {
            const alert = use_alert_store.getState().add_alert( {
                provider_id: `oura`,
                metric_id: `hrv`,
                threshold_sigma: 2,
                lookback_days: 7,
                check_time: `09:00`,
            } )

            use_alert_store.getState().update_alert( alert.id, { threshold_sigma: 3, check_time: `11:00` } )
            const [ updated ] = use_alert_store.getState().alerts
            expect( updated.threshold_sigma ).toBe( 3 )
            expect( updated.check_time ).toBe( `11:00` )
            expect( updated.lookback_days ).toBe( 7 ) // unchanged
        } )

    } )

    describe( `set_evaluation`, () => {

        it( `stores evaluation result for an alert`, () => {
            const result = { status: `red`, z_score: 2.5, mean: 50, std_dev: 10, current_value: 75 }
            use_alert_store.getState().set_evaluation( `a1`, result )
            expect( use_alert_store.getState().evaluations[ `a1` ] ).toEqual( result )
        } )

        it( `persists evaluations to localStorage`, () => {
            const result = { status: `green`, z_score: 0.3 }
            use_alert_store.getState().set_evaluation( `a1`, result )
            const stored = get_local( `evaluations` )
            expect( stored[ `a1` ] ).toEqual( result )
        } )

    } )

    describe( `merge_evaluations`, () => {

        it( `merges a new evaluation when none exists`, () => {
            const incoming = { a1: { status: `green`, z_score: 0.5, checked_at: 1000 } }
            use_alert_store.getState().merge_evaluations( incoming )
            expect( use_alert_store.getState().evaluations.a1 ).toEqual( incoming.a1 )
        } )

        it( `replaces existing evaluation when incoming is newer`, () => {
            use_alert_store.getState().set_evaluation( `a1`, { status: `green`, checked_at: 1000 } )
            const incoming = { a1: { status: `red`, checked_at: 2000 } }
            use_alert_store.getState().merge_evaluations( incoming )
            expect( use_alert_store.getState().evaluations.a1.status ).toBe( `red` )
            expect( use_alert_store.getState().evaluations.a1.checked_at ).toBe( 2000 )
        } )

        it( `keeps existing evaluation when incoming is older`, () => {
            use_alert_store.getState().set_evaluation( `a1`, { status: `red`, checked_at: 2000 } )
            const incoming = { a1: { status: `green`, checked_at: 1000 } }
            use_alert_store.getState().merge_evaluations( incoming )
            expect( use_alert_store.getState().evaluations.a1.status ).toBe( `red` )
            expect( use_alert_store.getState().evaluations.a1.checked_at ).toBe( 2000 )
        } )

        it( `handles mixed newer and older evaluations`, () => {
            use_alert_store.getState().set_evaluation( `a1`, { status: `green`, checked_at: 2000 } )
            use_alert_store.getState().set_evaluation( `a2`, { status: `green`, checked_at: 1000 } )
            const incoming = {
                a1: { status: `red`, checked_at: 1000 },   // older — keep existing
                a2: { status: `red`, checked_at: 2000 },   // newer — replace
            }
            use_alert_store.getState().merge_evaluations( incoming )
            expect( use_alert_store.getState().evaluations.a1.status ).toBe( `green` )
            expect( use_alert_store.getState().evaluations.a2.status ).toBe( `red` )
        } )

        it( `persists merged evaluations to localStorage when changed`, () => {
            const incoming = { a1: { status: `red`, checked_at: 1000 } }
            use_alert_store.getState().merge_evaluations( incoming )
            const stored = get_local( `evaluations` )
            expect( stored.a1.status ).toBe( `red` )
        } )

        it( `does not persist when nothing changed`, () => {
            use_alert_store.getState().set_evaluation( `a1`, { status: `red`, checked_at: 2000 } )
            localStorage.clear() // clear to detect if it gets written again
            const incoming = { a1: { status: `green`, checked_at: 1000 } } // older — no change
            use_alert_store.getState().merge_evaluations( incoming )
            const stored = localStorage.getItem( `ghm_evaluations` )
            expect( stored ).toBeNull()
        } )

    } )

} )
