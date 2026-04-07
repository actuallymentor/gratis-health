import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock dependencies
const mock_navigate = vi.fn()

vi.mock( `react-router-dom`, () => ( {
    useNavigate: () => mock_navigate,
} ) )

vi.mock( `../../stores/provider_store.js`, () => {
    const mock_fn = vi.fn( () => false )
    return {
        use_provider_store: vi.fn( ( selector ) => selector( { is_expiring_soon: mock_fn } ) ),
        __mock_is_expiring_soon: mock_fn,
    }
} )

vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_providers: vi.fn( () => [
        { id: `oura`, name: `Oura Ring` },
    ] ),
} ) )

import { __mock_is_expiring_soon } from '../../stores/provider_store.js'

describe( `TokenExpiryBanner`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        __mock_is_expiring_soon.mockReturnValue( false )
    } )

    it( `renders nothing when no providers are expiring`, () => {
        const { container } = render( <TokenExpiryBanner /> )
        expect( container.innerHTML ).toBe( `` )
    } )

    it( `renders banner when a provider is expiring soon`, () => {
        __mock_is_expiring_soon.mockReturnValue( true )
        render( <TokenExpiryBanner /> )
        expect( screen.getByText( /Oura Ring connection expires soon/ ) ).toBeTruthy()
    } )

    it( `renders a Reconnect button`, () => {
        __mock_is_expiring_soon.mockReturnValue( true )
        render( <TokenExpiryBanner /> )
        expect( screen.getByText( `Reconnect` ) ).toBeTruthy()
    } )

    it( `navigates to /settings when Reconnect is clicked`, () => {
        __mock_is_expiring_soon.mockReturnValue( true )
        render( <TokenExpiryBanner /> )
        fireEvent.click( screen.getByText( `Reconnect` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

} )

// Lazy import after mocks are set up
import TokenExpiryBanner from './TokenExpiryBanner.jsx'
