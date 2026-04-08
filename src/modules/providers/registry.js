import oura_provider from './oura/index.js'

// All registered wearable providers
const providers = [ oura_provider ]

/**
 * Get a provider by its unique ID
 * @param {string} provider_id
 * @returns {Object|undefined} The provider module, or undefined if not found
 */
export const get_provider = ( provider_id ) =>
    providers.find( p => p.id === provider_id )

/**
 * Get all registered providers
 * @returns {Object[]} Array of provider modules
 */
export const get_all_providers = () => providers

/**
 * Get a flat list of all metrics across all providers, annotated with provider info
 * @returns {Array<{ id: string, label: string, unit: string, provider_id: string, provider_name: string }>}
 */
export const get_all_metrics = () =>
    providers.flatMap( p =>
        p.metrics.map( m => ( {
            ...m,
            provider_id: p.id,
            provider_name: p.name,
            provider_icon: p.icon || null,
        } ) )
    )
