import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import NavBar from './NavBar.jsx'


const render_nav = ( initial_route = `/` ) =>
    render(
        <MemoryRouter initialEntries={ [ initial_route ] }>
            <NavBar />
        </MemoryRouter>
    )


describe( `NavBar`, () => {

    it( `renders the brand text`, () => {
        render_nav()
        expect( screen.getByText( `Gratis` ) ).toBeInTheDocument()
    } )

    it( `renders Dashboard link`, () => {
        render_nav()
        const link = screen.getByText( `Dashboard` )
        expect( link ).toBeInTheDocument()
        expect( link.closest( `a` ) ).toHaveAttribute( `href`, `/` )
    } )

    it( `renders Alerts link`, () => {
        render_nav()
        const link = screen.getByText( `Alerts` )
        expect( link ).toBeInTheDocument()
        expect( link.closest( `a` ) ).toHaveAttribute( `href`, `/alerts` )
    } )

    it( `renders Settings link`, () => {
        render_nav()
        const link = screen.getByText( `Settings` )
        expect( link ).toBeInTheDocument()
        expect( link.closest( `a` ) ).toHaveAttribute( `href`, `/settings` )
    } )

    it( `highlights the active route`, () => {
        render_nav( `/alerts` )
        const link = screen.getByText( `Alerts` ).closest( `a` )
        expect( link.className ).toMatch( /active/ )
    } )

    it( `does not highlight non-active routes`, () => {
        render_nav( `/alerts` )
        const settings_link = screen.getByText( `Settings` ).closest( `a` )
        expect( settings_link.className ).not.toMatch( /active/ )
    } )

} )
