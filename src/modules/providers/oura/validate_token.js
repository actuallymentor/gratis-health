import { log } from 'mentie'
import { get_local } from '../../storage/local_storage.js'

/**
 * Validate the stored Oura access token
 * @param {string} access_token - The token to validate
 * @returns {Promise<{ valid: boolean, expires_at: number|null }>}
 */
export const validate_token = async ( access_token ) => {

    if( !access_token ) return { valid: false, expires_at: null }

    // Check local expiry first to avoid unnecessary API calls
    const providers = get_local( `providers` ) || {}
    const oura_data = providers.oura
    if( oura_data?.expires_at && Date.now() > oura_data.expires_at ) {
        log.info( `Oura token has expired` )
        return { valid: false, expires_at: oura_data.expires_at }
    }

    // Lightweight API call to verify the token is accepted
    try {
        const response = await fetch( `https://api.ouraring.com/v2/usercollection/personal_info`, {
            headers: { Authorization: `Bearer ${ access_token }` },
        } )

        if( response.ok ) {
            log.debug( `Oura token is valid` )
            return { valid: true, expires_at: oura_data?.expires_at || null }
        }

        log.warn( `Oura token validation failed: ${ response.status }` )
        return { valid: false, expires_at: oura_data?.expires_at || null }

    } catch ( error ) {
        // Network error — assume token is valid but we can't reach the API
        log.warn( `Could not validate Oura token (network error):`, error.message )
        return { valid: true, expires_at: oura_data?.expires_at || null }
    }

}
