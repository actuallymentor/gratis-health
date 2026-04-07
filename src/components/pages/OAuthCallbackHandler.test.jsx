import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'

// Mock dependencies
const mock_navigate = vi.fn()
const mock_connect_provider = vi.fn()

vi.mock( `react-router-dom`, () => ( {
    useParams: () => ( { provider_id: `oura` } ),
    useNavigate: () => mock_navigate,
} ) )

vi.mock( `react-hot-toast`, () => ( {
    default: {
        success: vi.fn(),
        error: vi.fn(),
    },
} ) )

vi.mock( `../../stores/provider_store.js`, () => ( {
    use_provider_store: vi.fn( ( selector ) => selector( {
        connect_provider: mock_connect_provider,
    } ) ),
} ) )

import toast from 'react-hot-toast'
import OAuthCallbackHandler from './OAuthCallbackHandler.jsx'

describe( `OAuthCallbackHandler`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        sessionStorage.clear()
        // Reset hash
        window.location.hash = ``
    } )

    it( `shows error toast and navigates when hash is empty`, () => {
        window.location.hash = ``
        render( <OAuthCallbackHandler /> )
        expect( toast.error ).toHaveBeenCalled()
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

    it( `shows error toast when state param does not match stored state`, () => {
        sessionStorage.setItem( `oauth_state`, `correct_state` )
        window.location.hash = `#access_token=abc&state=wrong_state&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( toast.error ).toHaveBeenCalledWith( expect.stringContaining( `verification failed` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

    it( `proceeds when no state param is present`, () => {
        window.location.hash = `#access_token=abc&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( mock_connect_provider ).toHaveBeenCalled()
    } )

    it( `cleans up sessionStorage oauth_state after processing`, () => {
        sessionStorage.setItem( `oauth_state`, `my_state` )
        window.location.hash = `#access_token=abc&state=my_state&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( sessionStorage.getItem( `oauth_state` ) ).toBeNull()
    } )

    it( `shows error toast when access_token is missing`, () => {
        window.location.hash = `#expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( toast.error ).toHaveBeenCalledWith( expect.stringContaining( `no access token` ) )
    } )

    it( `calls connect_provider with correct params on success`, () => {
        window.location.hash = `#access_token=my_token&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( mock_connect_provider ).toHaveBeenCalledWith( `oura`, expect.objectContaining( {
            access_token: `my_token`,
            connected: true,
        } ) )
    } )

    it( `computes expires_at from expires_in`, () => {
        const before = Date.now()
        window.location.hash = `#access_token=tok&expires_in=3600`
        render( <OAuthCallbackHandler /> )

        const [ , call_args ] = mock_connect_provider.mock.calls[ 0 ]
        // 3600 seconds = 3600000 ms from now
        expect( call_args.expires_at ).toBeGreaterThanOrEqual( before + 3_600_000 )
        expect( call_args.expires_at ).toBeLessThanOrEqual( Date.now() + 3_600_000 )
    } )

    it( `defaults to 30-day expiry when expires_in is absent`, () => {
        const before = Date.now()
        window.location.hash = `#access_token=tok`
        render( <OAuthCallbackHandler /> )

        const [ , call_args ] = mock_connect_provider.mock.calls[ 0 ]
        const thirty_days_ms = 30 * 24 * 60 * 60 * 1000
        expect( call_args.expires_at ).toBeGreaterThanOrEqual( before + thirty_days_ms )
    } )

    it( `navigates to /settings and shows success toast`, () => {
        window.location.hash = `#access_token=tok&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( toast.success ).toHaveBeenCalled()
        expect( mock_navigate ).toHaveBeenCalledWith( `/settings` )
    } )

    it( `renders Connecting... text while processing`, () => {
        window.location.hash = `#access_token=tok&expires_in=86400`
        render( <OAuthCallbackHandler /> )
        expect( screen.getByText( `Connecting...` ) ).toBeTruthy()
    } )

} )
