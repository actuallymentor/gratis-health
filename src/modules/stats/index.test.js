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

} )
