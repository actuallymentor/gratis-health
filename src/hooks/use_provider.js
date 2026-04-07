import { use_provider_store } from '../stores/provider_store.js'

/**
 * Hook for a single provider's connection state and actions
 * @param {string} provider_id
 * @returns {{ is_connected: boolean, is_expiring_soon: boolean, token: string|null, connect: Function, disconnect: Function }}
 */
export const use_provider = ( provider_id ) => {

    const is_connected = use_provider_store( s => s.is_connected( provider_id ) )
    const is_expiring_soon = use_provider_store( s => s.is_expiring_soon( provider_id ) )
    const token = use_provider_store( s => s.get_token( provider_id ) )
    const connect = use_provider_store( s => s.connect_provider )
    const disconnect = use_provider_store( s => s.disconnect_provider )

    return { is_connected, is_expiring_soon, token, connect, disconnect }

}
