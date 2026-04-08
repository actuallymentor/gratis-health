import { describe, it, expect } from 'vitest'
import { compute_mean, compute_std_dev, compute_z_score } from './index.js'

describe( `compute_mean`, () => {

    it( `returns 0 for empty array`, () => {
        expect( compute_mean( [] ) ).toBe( 0 )
    } )

    it( `returns the single value for a one-element array`, () => {
        expect( compute_mean( [ 42 ] ) ).toBe( 42 )
    } )

    it( `computes the arithmetic mean`, () => {
        expect( compute_mean( [ 2, 4, 6 ] ) ).toBe( 4 )
    } )

    it( `handles negative values`, () => {
        expect( compute_mean( [ -10, 10 ] ) ).toBe( 0 )
    } )

    it( `handles decimal values`, () => {
        expect( compute_mean( [ 1.5, 2.5 ] ) ).toBe( 2 )
    } )

    it( `returns NaN when array contains NaN`, () => {
        expect( compute_mean( [ 10, NaN, 20 ] ) ).toBeNaN()
    } )

    it( `returns Infinity when array contains Infinity`, () => {
        expect( compute_mean( [ 10, Infinity ] ) ).toBe( Infinity )
    } )

    it( `handles very large numbers without overflow`, () => {
        const big = Number.MAX_SAFE_INTEGER
        expect( compute_mean( [ big, big ] ) ).toBe( big )
    } )

    it( `handles all zeros`, () => {
        expect( compute_mean( [ 0, 0, 0 ] ) ).toBe( 0 )
    } )

} )

describe( `compute_std_dev`, () => {

    it( `returns 0 for empty array`, () => {
        expect( compute_std_dev( [] ) ).toBe( 0 )
    } )

    it( `returns 0 for single element`, () => {
        expect( compute_std_dev( [ 5 ] ) ).toBe( 0 )
    } )

    it( `returns 0 when all values are identical`, () => {
        expect( compute_std_dev( [ 3, 3, 3, 3 ] ) ).toBe( 0 )
    } )

    it( `computes population standard deviation`, () => {
        // Population std dev of [2, 4, 4, 4, 5, 5, 7, 9] = 2.0
        const values = [ 2, 4, 4, 4, 5, 5, 7, 9 ]
        expect( compute_std_dev( values ) ).toBeCloseTo( 2.0, 5 )
    } )

    it( `computes std dev for two values`, () => {
        // [0, 10] -> mean=5, diffs=[-5, 5], variance=25, std_dev=5
        expect( compute_std_dev( [ 0, 10 ] ) ).toBe( 5 )
    } )

    it( `returns NaN when array contains NaN`, () => {
        expect( compute_std_dev( [ 10, NaN, 20 ] ) ).toBeNaN()
    } )

    it( `handles negative values correctly`, () => {
        // [-10, -20, -30] => mean=-20, diffs=[10,0,-10], variance=200/3=66.67, std=8.165
        expect( compute_std_dev( [ -10, -20, -30 ] ) ).toBeCloseTo( 8.165, 2 )
    } )

} )

describe( `compute_z_score`, () => {

    it( `returns z_score 0 when std_dev is 0 (all identical values)`, () => {
        const result = compute_z_score( 5, [ 5, 5, 5 ] )
        expect( result.z_score ).toBe( 0 )
        expect( result.mean ).toBe( 5 )
        expect( result.std_dev ).toBe( 0 )
    } )

    it( `computes correct z-score for value at the mean`, () => {
        const result = compute_z_score( 50, [ 40, 50, 60 ] )
        expect( result.z_score ).toBe( 0 )
        expect( result.mean ).toBe( 50 )
    } )

    it( `computes correct z-score for value above the mean`, () => {
        // mean=50, std_dev ~8.165, value=60 => z = |60-50|/8.165 ~ 1.22
        const result = compute_z_score( 60, [ 40, 50, 60 ] )
        expect( result.z_score ).toBeCloseTo( 1.2247, 2 )
    } )

    it( `uses absolute value — below the mean gives positive z`, () => {
        const result = compute_z_score( 40, [ 40, 50, 60 ] )
        expect( result.z_score ).toBeCloseTo( 1.2247, 2 )
    } )

    it( `returns correct mean and std_dev`, () => {
        const result = compute_z_score( 100, [ 10, 20, 30 ] )
        expect( result.mean ).toBe( 20 )
        expect( result.std_dev ).toBeCloseTo( 8.165, 2 )
    } )

    it( `returns z_score 0 when history has only one element (std_dev is 0)`, () => {
        const result = compute_z_score( 100, [ 50 ] )
        expect( result.z_score ).toBe( 0 )
        expect( result.std_dev ).toBe( 0 )
    } )

    it( `returns NaN z_score when history contains NaN`, () => {
        const result = compute_z_score( 50, [ 10, NaN, 30 ] )
        expect( result.z_score ).toBeNaN()
    } )

    it( `handles current value of 0 (not null)`, () => {
        const result = compute_z_score( 0, [ 10, 20, 30 ] )
        expect( result.z_score ).toBeCloseTo( 2.449, 2 )
        expect( result.mean ).toBe( 20 )
    } )

    it( `handles negative current value`, () => {
        const result = compute_z_score( -10, [ 10, 20, 30 ] )
        // z = |-10 - 20| / 8.165 = 30 / 8.165 = 3.674
        expect( result.z_score ).toBeCloseTo( 3.674, 2 )
    } )

} )
