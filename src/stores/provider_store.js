import { create } from 'zustand'
import { log } from 'mentie'
import { get_local, set_local } from '../modules/storage/local_storage.js'

const STORAGE_KEY = `providers`

// 3 days in milliseconds — threshold for "expiring soon" warning
const EXPIRY_WARNING_MS = 3 * 24 * 60 * 60 * 1000

/**
 * Zustand store for managing wearable provider connections and OAuth tokens
 */
export const use_provider_store = create( ( set, get ) => ( {

    // Map of provider_id -> { access_token, expires_at, scopes, connected }
    providers: {},

    /**
     * Hydrate provider state from localStorage
     */
    load_providers: () => {
        const stored = get_local( STORAGE_KEY ) || {}
        log.debug( `Loaded ${ Object.keys( stored ).length } provider(s) from storage` )
        set( { providers: stored } )
    },

    /**
     * Store a new provider connection after OAuth
     * @param {string} provider_id
     * @param {Object} token_data - { access_token, expires_at, scopes }
     */
    connect_provider: ( provider_id, token_data ) => {

        const providers = {
            ...get().providers,
            [ provider_id ]: { ...token_data, connected: true },
        }

        set( { providers } )
        set_local( STORAGE_KEY, providers )
        log.info( `Provider "${ provider_id }" connected` )

    },

    /**
     * Remove a provider connection
     * @param {string} provider_id
     */
    disconnect_provider: ( provider_id ) => {

        const remaining = { ...get().providers }
        delete remaining[ provider_id ]

        set( { providers: remaining } )
        set_local( STORAGE_KEY, remaining )
        log.info( `Provider "${ provider_id }" disconnected` )

    },

    /**
     * Get the access token for a provider (null if expired or not connected)
     * @param {string} provider_id
     * @returns {string|null}
     */
    get_token: ( provider_id ) => {
        const provider = get().providers[ provider_id ]
        if( !provider?.access_token ) return null
        if( provider.expires_at && Date.now() > provider.expires_at ) return null
        return provider.access_token
    },

    /**
     * Check if a provider is connected (may have expired token)
     * @param {string} provider_id
     * @returns {boolean}
     */
    is_connected: ( provider_id ) => {
        const provider = get().providers[ provider_id ]
        return !!provider?.connected
    },

    /**
     * Check if a provider's token has expired
     * @param {string} provider_id
     * @returns {boolean}
     */
    is_expired: ( provider_id ) => {
        const provider = get().providers[ provider_id ]
        if( !provider?.expires_at ) return false
        return Date.now() > provider.expires_at
    },

    /**
     * Check if a provider's token expires within 3 days
     * @param {string} provider_id
     * @returns {boolean}
     */
    is_expiring_soon: ( provider_id ) => {
        const provider = get().providers[ provider_id ]
        if( !provider?.expires_at ) return false
        return provider.expires_at - Date.now() < EXPIRY_WARNING_MS && Date.now() < provider.expires_at
    },

} ) )
