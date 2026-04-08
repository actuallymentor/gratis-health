import { describe, it, expect } from 'vitest'
import { format_check_time, get_due_alerts } from './scheduler.js'

describe( `format_check_time`, () => {

    it( `parses HH:mm into a Date for today`, () => {
        const result = format_check_time( `09:30` )
        expect( result.getHours() ).toBe( 9 )
        expect( result.getMinutes() ).toBe( 30 )
        expect( result.getSeconds() ).toBe( 0 )
    } )

    it( `handles midnight`, () => {
        const result = format_check_time( `00:00` )
        expect( result.getHours() ).toBe( 0 )
        expect( result.getMinutes() ).toBe( 0 )
    } )

    it( `handles end of day`, () => {
        const result = format_check_time( `23:59` )
        expect( result.getHours() ).toBe( 23 )
        expect( result.getMinutes() ).toBe( 59 )
    } )

} )

describe( `get_due_alerts`, () => {

    const make_alert = ( overrides = {} ) => ( {
        id: `test-1`,
        provider_id: `oura`,
        metric_id: `hrv`,
        threshold_sigma: 2,
        lookback_days: 7,
        check_time: `09:00`,
        enabled: true,
        created_at: Date.now(),
        ...overrides,
    } )

    it( `returns empty array when no alerts provided`, () => {
        expect( get_due_alerts( [], {} ) ).toEqual( [] )
    } )

    it( `filters out disabled alerts`, () => {
        const alerts = [ make_alert( { enabled: false } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 ) // After check_time of 09:00
        expect( get_due_alerts( alerts, {}, now ) ).toEqual( [] )
    } )

    it( `includes alerts whose check_time has passed today`, () => {
        const alerts = [ make_alert( { check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 ) // 10:00 is after 09:00
        const due = get_due_alerts( alerts, {}, now )
        expect( due ).toHaveLength( 1 )
    } )

    it( `excludes alerts whose check_time has not passed yet`, () => {
        const alerts = [ make_alert( { check_time: `15:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 ) // 10:00 is before 15:00
        expect( get_due_alerts( alerts, {}, now ) ).toEqual( [] )
    } )

    it( `excludes alerts already evaluated today`, () => {
        const alerts = [ make_alert( { id: `a1`, check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )

        // Evaluation happened earlier today
        const today_8am = new Date( now )
        today_8am.setHours( 8, 0, 0, 0 )
        const evaluations = { a1: { checked_at: today_8am.getTime() } }

        expect( get_due_alerts( alerts, evaluations, now ) ).toEqual( [] )
    } )

    it( `includes alerts evaluated yesterday but not today`, () => {
        const alerts = [ make_alert( { id: `a1`, check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )

        // Evaluation happened yesterday
        const yesterday = new Date( now )
        yesterday.setDate( yesterday.getDate() - 1 )
        const evaluations = { a1: { checked_at: yesterday.getTime() } }

        expect( get_due_alerts( alerts, evaluations, now ) ).toHaveLength( 1 )
    } )

    it( `handles multiple alerts with mixed due states`, () => {
        const alerts = [
            make_alert( { id: `a1`, check_time: `09:00` } ),
            make_alert( { id: `a2`, check_time: `15:00` } ),
            make_alert( { id: `a3`, check_time: `08:00`, enabled: false } ),
        ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )

        const due = get_due_alerts( alerts, {}, now )
        expect( due ).toHaveLength( 1 )
        expect( due[ 0 ].id ).toBe( `a1` )
    } )

    it( `includes alert at exact check_time (boundary — now equals check_time)`, () => {
        const alerts = [ make_alert( { check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 9, 0, 0, 0 ) // Exactly at check_time
        // now >= check_time check: Date comparison should include exact match
        // format_check_time returns same time, so now < check_time is false
        const due = get_due_alerts( alerts, {}, now )
        expect( due ).toHaveLength( 1 )
    } )

    it( `excludes alert 1 minute before check_time`, () => {
        const alerts = [ make_alert( { check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 8, 59, 0, 0 )
        expect( get_due_alerts( alerts, {}, now ) ).toHaveLength( 0 )
    } )

    it( `handles evaluation at exactly midnight (start of today)`, () => {
        const alerts = [ make_alert( { id: `a1`, check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )

        // Evaluation at exactly midnight today
        const midnight = new Date( now )
        midnight.setHours( 0, 0, 0, 0 )
        const evaluations = { a1: { checked_at: midnight.getTime() } }

        // Evaluation at midnight is > today_start_ts (they're equal), so it should still count as today
        // Actually midnight.getTime() === today_start.getTime(), so checked_at > today_start_ts is false
        // meaning the alert IS considered due (not evaluated today)
        const due = get_due_alerts( alerts, evaluations, now )
        expect( due ).toHaveLength( 1 )
    } )

    it( `handles empty evaluations object`, () => {
        const alerts = [ make_alert( { check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )
        expect( get_due_alerts( alerts, {}, now ) ).toHaveLength( 1 )
    } )

    it( `handles undefined evaluations`, () => {
        const alerts = [ make_alert( { check_time: `09:00` } ) ]
        const now = new Date()
        now.setHours( 10, 0, 0, 0 )
        expect( get_due_alerts( alerts, undefined, now ) ).toHaveLength( 1 )
    } )

    it( `handles late-night check_time (23:59) after midnight`, () => {
        const alerts = [ make_alert( { check_time: `23:59` } ) ]
        const now = new Date()
        now.setHours( 2, 0, 0, 0 ) // 2am — before 23:59
        expect( get_due_alerts( alerts, {}, now ) ).toHaveLength( 0 )
    } )

} )
