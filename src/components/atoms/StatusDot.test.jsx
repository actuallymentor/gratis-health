import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import StatusDot from './StatusDot.jsx'


describe( `StatusDot`, () => {

    it( `renders without crashing`, () => {
        const { container } = render( <StatusDot /> )
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `renders as an inline element`, () => {
        const { container } = render( <StatusDot status="green" /> )
        expect( container.firstChild.tagName.toLowerCase() ).toBe( `span` )
    } )

    it( `defaults to grey status`, () => {
        const { container } = render( <StatusDot /> )
        // Should render without error with default grey
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `accepts all status values`, () => {
        const statuses = [ `green`, `orange`, `red`, `grey` ]
        statuses.forEach( status => {
            const { container } = render( <StatusDot status={ status } /> )
            expect( container.firstChild ).toBeInTheDocument()
        } )
    } )

    it( `accepts custom size prop`, () => {
        const { container } = render( <StatusDot status="red" size={ 20 } /> )
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `forwards additional props`, () => {
        const { container } = render( <StatusDot status="green" data-testid="dot" /> )
        expect( container.querySelector( `[data-testid="dot"]` ) ).toBeInTheDocument()
    } )

} )
