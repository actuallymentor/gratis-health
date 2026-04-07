import styled from 'styled-components'
import Button from '../atoms/Button.jsx'
import Badge from '../atoms/Badge.jsx'
import StatusDot from '../atoms/StatusDot.jsx'
import { use_provider_store } from '../../stores/provider_store.js'
import { random_string_of_length } from 'mentie'

const Card = styled.div`
    display: flex;
    align-items: center;
    gap: var(--space-m);
    padding: var(--space-l);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
`

const Info = styled.div`
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
`

const Name = styled.span`
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--font-size-h3);
`

const StatusText = styled.span`
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
    display: flex;
    align-items: center;
    gap: var(--space-xs);
`

const ExpiryWarning = styled.span`
    color: var(--status-orange);
    font-size: var(--font-size-small);
    font-weight: 600;
`

/**
 * Card showing a provider's connection status with connect/disconnect actions
 * @param {Object} props
 * @param {Object} props.provider - Provider module (id, name, oauth, etc.)
 */
export default function ProviderCard( { provider } ) {

    const is_connected = use_provider_store( s => s.is_connected( provider.id ) )
    const is_expired = use_provider_store( s => s.is_expired( provider.id ) )
    const is_expiring = use_provider_store( s => s.is_expiring_soon( provider.id ) )
    const disconnect_provider = use_provider_store( s => s.disconnect_provider )

    const initiate_oauth = () => {

        const { oauth } = provider
        const client_id = import.meta.env.VITE_OURA_CLIENT_ID

        if( !client_id ) {
            alert( `Missing VITE_OURA_CLIENT_ID in environment. Add it to your .env file.` )
            return
        }

        // Generate and store a state nonce for CSRF protection
        const state = random_string_of_length( 32 )
        sessionStorage.setItem( `oauth_state`, state )

        const redirect_uri = `${ window.location.origin }/settings/connect/${ provider.id }`
        const scope = oauth.scopes.join( ` ` )

        const url = `${ oauth.authorize_url }?response_type=${ oauth.response_type }&client_id=${ encodeURIComponent( client_id ) }&redirect_uri=${ encodeURIComponent( redirect_uri ) }&scope=${ encodeURIComponent( scope ) }&state=${ encodeURIComponent( state ) }`

        window.location.href = url

    }

    const handle_disconnect = () => disconnect_provider( provider.id )

    const expiry_text = () => {
        const provider_data = use_provider_store.getState().providers[ provider.id ]
        if( !provider_data?.expires_at ) return null
        const days_left = Math.ceil( ( provider_data.expires_at - Date.now() ) / ( 24 * 60 * 60 * 1000 ) )
        return `Expires in ${ days_left } day${ days_left === 1 ? `` : `s` }`
    }

    return <Card>

        <Info>
            <Name>{ provider.name }</Name>
            <StatusText>
                <StatusDot status={ is_expired ? `orange` : is_connected ? `green` : `grey` } />
                { is_expired ? `Expired` : is_connected ? `Connected` : `Not connected` }
            </StatusText>
            { is_connected && !is_expired && <Badge>{ provider.metrics.length } metrics available</Badge> }
            { is_expired && <ExpiryWarning>Token expired — reconnect to resume monitoring</ExpiryWarning> }
            { is_expiring && !is_expired && <ExpiryWarning>{ expiry_text() } — reconnect soon</ExpiryWarning> }
        </Info>

        { is_expired
            ? <Button onClick={ initiate_oauth }>Reconnect</Button>
            : is_connected
                ? <Button variant="danger" onClick={ handle_disconnect }>Disconnect</Button>
                : <Button onClick={ initiate_oauth }>Connect</Button> }

    </Card>

}
