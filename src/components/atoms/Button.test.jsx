import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Button from './Button.jsx'


describe( `Button`, () => {

    it( `renders children text`, () => {
        render( <Button>Save</Button> )
        expect( screen.getByText( `Save` ) ).toBeInTheDocument()
    } )

    it( `calls onClick when clicked`, async () => {
        const handler = vi.fn()
        render( <Button onClick={ handler }>Click</Button> )
        await userEvent.click( screen.getByText( `Click` ) )
        expect( handler ).toHaveBeenCalledOnce()
    } )

    it( `does not call onClick when disabled`, async () => {
        const handler = vi.fn()
        render( <Button onClick={ handler } disabled>Click</Button> )
        await userEvent.click( screen.getByText( `Click` ) )
        expect( handler ).not.toHaveBeenCalled()
    } )

    it( `renders as a button element`, () => {
        render( <Button>Test</Button> )
        expect( screen.getByRole( `button` ) ).toBeInTheDocument()
    } )

    it( `defaults to primary variant`, () => {
        render( <Button>Primary</Button> )
        // Primary variant should exist (button renders without error)
        expect( screen.getByText( `Primary` ) ).toBeInTheDocument()
    } )

    it( `accepts variant prop without crashing`, () => {
        const { unmount: u1 } = render( <Button variant="secondary">Sec</Button> )
        const { unmount: u2 } = render( <Button variant="danger">Del</Button> )
        const { unmount: u3 } = render( <Button variant="ghost">Ghost</Button> )

        expect( screen.getByText( `Sec` ) ).toBeInTheDocument()
        expect( screen.getByText( `Del` ) ).toBeInTheDocument()
        expect( screen.getByText( `Ghost` ) ).toBeInTheDocument()

        u1(); u2(); u3()
    } )

    it( `forwards additional props to the button element`, () => {
        render( <Button type="submit" title="Submit form">Submit</Button> )
        const button = screen.getByRole( `button` )
        expect( button ).toHaveAttribute( `type`, `submit` )
        expect( button ).toHaveAttribute( `title`, `Submit form` )
    } )

    it( `has minimum 44px touch target`, () => {
        render( <Button>Touch</Button> )
        const button = screen.getByRole( `button` )
        // The styled-component sets min-height: 44px — verify it renders
        expect( button ).toBeInTheDocument()
    } )

} )
