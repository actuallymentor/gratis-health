import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import Sparkline from './Sparkline.jsx'


describe( `Sparkline`, () => {

    it( `returns null when data_points is empty`, () => {
        const { container } = render( <Sparkline data_points={ [] } /> )
        expect( container.innerHTML ).toBe( `` )
    } )

    it( `renders an SVG element`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } /> )
        expect( container.querySelector( `svg` ) ).toBeTruthy()
    } )

    it( `renders a polyline for the data`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } /> )
        expect( container.querySelector( `polyline` ) ).toBeTruthy()
    } )

    it( `renders mean reference line when mean is provided`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } mean={ 20 } /> )
        const lines = container.querySelectorAll( `line` )
        expect( lines.length ).toBe( 1 )
    } )

    it( `does not render mean line when mean is null`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } mean={ null } /> )
        const lines = container.querySelectorAll( `line` )
        expect( lines.length ).toBe( 0 )
    } )

    it( `renders sigma bands when mean and std_dev are provided`, () => {
        const { container } = render(
            <Sparkline data_points={ [ 10, 20, 30 ] } mean={ 20 } std_dev={ 5 } threshold_sigma={ 2 } />
        )
        const rects = container.querySelectorAll( `rect` )
        // Should have 2 bands: threshold sigma (outer) and 1-sigma (inner)
        expect( rects.length ).toBe( 2 )
    } )

    it( `does not render sigma bands when std_dev is null`, () => {
        const { container } = render(
            <Sparkline data_points={ [ 10, 20, 30 ] } mean={ 20 } std_dev={ null } />
        )
        const rects = container.querySelectorAll( `rect` )
        expect( rects.length ).toBe( 0 )
    } )

    it( `uses custom color when provided`, () => {
        const { container } = render(
            <Sparkline data_points={ [ 10, 20, 30 ] } color="var(--status-red)" />
        )
        const polyline = container.querySelector( `polyline` )
        expect( polyline.getAttribute( `stroke` ) ).toBe( `var(--status-red)` )
    } )

    it( `defaults to accent color when no color provided`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } /> )
        const polyline = container.querySelector( `polyline` )
        expect( polyline.getAttribute( `stroke` ) ).toBe( `var(--color-accent)` )
    } )

    it( `handles single data point gracefully`, () => {
        const { container } = render( <Sparkline data_points={ [ 42 ] } /> )
        // Should still render — single point creates a dot
        expect( container.querySelector( `svg` ) ).toBeTruthy()
        expect( container.querySelector( `polyline` ) ).toBeTruthy()
    } )

    it( `handles identical data points without division errors`, () => {
        const { container } = render(
            <Sparkline data_points={ [ 50, 50, 50 ] } mean={ 50 } std_dev={ 0 } />
        )
        // Should render without crashing even when range is 0
        expect( container.querySelector( `svg` ) ).toBeTruthy()
    } )

    it( `sets correct viewBox dimensions`, () => {
        const { container } = render( <Sparkline data_points={ [ 10, 20, 30 ] } /> )
        const svg = container.querySelector( `svg` )
        expect( svg.getAttribute( `viewBox` ) ).toBe( `0 0 200 60` )
    } )

} )
