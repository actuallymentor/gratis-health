import { use_provider_store } from '../stores/provider_store.js'
import { get_all_providers } from '../modules/providers/registry.js'

/**
 * Hook that returns all registered providers with their connection status
 * @returns {Array<{ id: string, name: string, connected: boolean, expiring: boolean }>}
 */
export const use_providers = () => {

    // Subscribe to providers state so we re-render on connection changes
    use_provider_store( s => s.providers )
    const is_connected = use_provider_store( s => s.is_connected )
    const is_expiring_soon = use_provider_store( s => s.is_expiring_soon )

    return get_all_providers().map( p => ( {
        ...p,
        connected: is_connected( p.id ),
        expiring: is_expiring_soon( p.id ),
    } ) )

}
