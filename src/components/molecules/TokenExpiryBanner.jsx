import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import Button from '../atoms/Button.jsx'
import { use_provider_store } from '../../stores/provider_store.js'
import { get_all_providers } from '../../modules/providers/registry.js'

const Banner = styled.div`
    display: flex;
    align-items: center;
    gap: var(--space-m);
    padding: var(--space-m) var(--space-l);
    background: var(--status-orange-bg);
    border: 1px solid var(--status-orange);
    border-radius: var(--radius);
    margin-bottom: var(--space-l);
`

const Message = styled.span`
    flex: 1;
    color: var(--status-orange);
    font-weight: 500;
`

/**
 * Warning banner shown when any provider's token expires within 3 days
 */
export default function TokenExpiryBanner() {

    const navigate = useNavigate()
    const is_expiring_soon = use_provider_store( s => s.is_expiring_soon )

    // Check all registered providers for expiring tokens
    const expiring_providers = get_all_providers().filter( p => is_expiring_soon( p.id ) )

    if( !expiring_providers.length ) return null

    const names = expiring_providers.map( p => p.name ).join( `, ` )

    return <Banner>
        <Message>{ names } connection expires soon — reconnect to keep receiving data.</Message>
        <Button variant="secondary" onClick={ () => navigate( `/settings` ) }>Reconnect</Button>
    </Banner>

}
