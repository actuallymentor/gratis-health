import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import toast from 'react-hot-toast'
import { log } from 'mentie'
import { use_provider_store } from '../../stores/provider_store.js'

const LoadingMessage = styled.p`
    color: var(--color-text-muted);
    text-align: center;
    padding: var(--space-3xl);
`

/**
 * Parse the URL hash fragment into key-value pairs
 * @param {string} hash - The hash string (with or without leading #)
 * @returns {Object} Parsed key-value pairs
 */
const parse_hash = ( hash ) => {

    const clean = hash.startsWith( `#` ) ? hash.slice( 1 ) : hash
    const params = new URLSearchParams( clean )
    const result = {}

    for( const [ key, value ] of params.entries() ) {
        result[ key ] = value
    }

    return result

}

/**
 * OAuth callback handler — parses the URL fragment, stores the token, and redirects
 */
export default function OAuthCallbackHandler() {

    const { provider_id } = useParams()
    const navigate = useNavigate()
    const connect_provider = use_provider_store( s => s.connect_provider )

    useEffect( () => {

        const { hash } = window.location

        if( !hash ) {
            log.warn( `OAuth callback missing hash fragment` )
            toast.error( `OAuth callback failed — no token received` )
            navigate( `/settings` )
            return
        }

        const params = parse_hash( hash )
        const { access_token, expires_in, state } = params

        // Verify CSRF state
        const stored_state = sessionStorage.getItem( `oauth_state` )
        if( state && stored_state && state !== stored_state ) {
            log.error( `OAuth state mismatch — possible CSRF attack` )
            toast.error( `OAuth verification failed — please try again` )
            navigate( `/settings` )
            return
        }

        // Clean up stored state
        sessionStorage.removeItem( `oauth_state` )

        if( !access_token ) {
            log.error( `OAuth callback missing access_token` )
            toast.error( `OAuth failed — no access token received` )
            navigate( `/settings` )
            return
        }

        // Compute token expiry
        const expires_at = expires_in
            ? Date.now() +  parseInt( expires_in, 10 ) * 1000 
            : Date.now() +  30 * 24 * 60 * 60 * 1000  // Default 30 days

        // Store the connection
        connect_provider( provider_id, {
            access_token,
            expires_at,
            scopes: params.scope ? params.scope.split( ` ` ) : [],
            connected: true,
        } )

        // Clear the hash from the URL for security
        window.history.replaceState( null, ``, window.location.pathname )

        log.info( `Provider "${ provider_id }" connected via OAuth` )
        toast.success( `${ provider_id } connected successfully!` )
        navigate( `/settings` )

    }, [] )

    // Brief loading state while processing
    return <LoadingMessage>Connecting...</LoadingMessage>

}
