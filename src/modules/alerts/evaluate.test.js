import { describe, it, expect } from 'vitest'
import { evaluate_alert } from './evaluate.js'

describe( `evaluate_alert`, () => {

    it( `returns grey when history is empty`, () => {
        const result = evaluate_alert( { threshold_sigma: 2 }, [], 50 )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when current_value is null`, () => {
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 50, 60, 70 ], null )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when current_value is undefined`, () => {
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 50, 60, 70 ], undefined )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns grey when fewer than 3 data points`, () => {
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 50, 60 ], 70 )
        expect( result.status ).toBe( `grey` )
    } )

    it( `returns green when z-score is below 1.0`, () => {
        // Values with mean=50, current=50 => z=0
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 45, 50, 55 ], 50 )
        expect( result.status ).toBe( `green` )
        expect( result.z_score ).toBe( 0 )
    } )

    it( `returns orange when z-score is between 1.0 and threshold`, () => {
        // Need z >= 1.0 but < 2.0
        // [40, 50, 60] => mean=50, std=8.165
        // value=60 => z = 10/8.165 = 1.22 — orange at threshold 2
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 40, 50, 60 ], 60 )
        expect( result.status ).toBe( `orange` )
        expect( result.z_score ).toBeGreaterThanOrEqual( 1.0 )
        expect( result.z_score ).toBeLessThan( 2 )
    } )

    it( `returns red when z-score meets or exceeds threshold`, () => {
        // [40, 50, 60] => mean=50, std=8.165
        // value=70 => z = 20/8.165 = 2.45 — red at threshold 2
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 40, 50, 60 ], 70 )
        expect( result.status ).toBe( `red` )
        expect( result.z_score ).toBeGreaterThanOrEqual( 2 )
    } )

    it( `returns red when z-score equals exactly the threshold`, () => {
        // Craft data where z = exactly 2: mean=100, std=10, value=120
        // [90, 90, 110, 110] => mean=100, variance=(100+100+100+100)/4=100, std=10
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 90, 90, 110, 110 ], 120 )
        // z = |120-100|/10 = 2.0 exactly
        expect( result.status ).toBe( `red` )
        expect( result.z_score ).toBe( 2.0 )
    } )

    it( `includes mean, std_dev, and current_value in result`, () => {
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 10, 20, 30 ], 20 )
        expect( result.mean ).toBe( 20 )
        expect( result.std_dev ).toBeCloseTo( 8.165, 2 )
        expect( result.current_value ).toBe( 20 )
    } )

    it( `handles all identical history values gracefully`, () => {
        // All same values => std=0 => z=0 => green
        const result = evaluate_alert( { threshold_sigma: 2 }, [ 50, 50, 50 ], 50 )
        expect( result.status ).toBe( `green` )
        expect( result.z_score ).toBe( 0 )
    } )

} )
