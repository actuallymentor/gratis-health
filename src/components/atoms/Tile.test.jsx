import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Tile from './Tile.jsx'


describe( `Tile`, () => {

    it( `renders children`, () => {
        render( <Tile>Hello World</Tile> )
        expect( screen.getByText( `Hello World` ) ).toBeInTheDocument()
    } )

    it( `defaults to grey status`, () => {
        const { container } = render( <Tile>Content</Tile> )
        // Should render without error with default grey status
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `accepts green status`, () => {
        const { container } = render( <Tile status="green">OK</Tile> )
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `accepts orange status`, () => {
        const { container } = render( <Tile status="orange">Warning</Tile> )
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `accepts red status`, () => {
        const { container } = render( <Tile status="red">Alert</Tile> )
        expect( container.firstChild ).toBeInTheDocument()
    } )

    it( `renders nested elements as children`, () => {
        render(
            <Tile status="green">
                <span>Line 1</span>
                <span>Line 2</span>
            </Tile>
        )
        expect( screen.getByText( `Line 1` ) ).toBeInTheDocument()
        expect( screen.getByText( `Line 2` ) ).toBeInTheDocument()
    } )

} )
