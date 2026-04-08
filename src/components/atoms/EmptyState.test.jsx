import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EmptyState from './EmptyState.jsx'


describe( `EmptyState`, () => {

    it( `renders the title`, () => {
        render( <EmptyState title="No data" /> )
        expect( screen.getByText( `No data` ) ).toBeInTheDocument()
    } )

    it( `renders description when provided`, () => {
        render( <EmptyState title="No data" description="Connect a device to get started." /> )
        expect( screen.getByText( `Connect a device to get started.` ) ).toBeInTheDocument()
    } )

    it( `does not render description when omitted`, () => {
        const { container } = render( <EmptyState title="No data" /> )
        // Only the title should be present, no paragraph text
        expect( container.querySelectorAll( `p` ) ).toHaveLength( 0 )
    } )

    it( `renders action button when label and handler provided`, () => {
        render( <EmptyState title="No data" action_label="Get Started" on_action={ () => {} } /> )
        expect( screen.getByText( `Get Started` ) ).toBeInTheDocument()
    } )

    it( `does not render button when action_label is missing`, () => {
        render( <EmptyState title="No data" on_action={ () => {} } /> )
        expect( screen.queryByRole( `button` ) ).toBeNull()
    } )

    it( `does not render button when on_action is missing`, () => {
        render( <EmptyState title="No data" action_label="Click Me" /> )
        expect( screen.queryByRole( `button` ) ).toBeNull()
    } )

    it( `calls on_action when button is clicked`, async () => {

        const handler = vi.fn()
        render( <EmptyState title="No data" action_label="Go" on_action={ handler } /> )

        await userEvent.click( screen.getByText( `Go` ) )
        expect( handler ).toHaveBeenCalledOnce()

    } )

} )
