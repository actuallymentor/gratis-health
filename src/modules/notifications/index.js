import { log } from 'mentie'

/**
 * Check if the browser supports the Notifications API
 * @returns {boolean}
 */
export const is_supported = () => `Notification` in window

/**
 * Get the current notification permission state
 * @returns {string} 'granted', 'denied', or 'default'
 */
export const get_permission = () => {

    if( !is_supported() ) return `denied`
    return Notification.permission

}

/**
 * Request notification permission from the user
 * @returns {Promise<string>} The permission result
 */
export const request_permission = async () => {

    if( !is_supported() ) {
        log.warn( `Browser does not support notifications` )
        return `denied`
    }

    const result = await Notification.requestPermission()
    log.info( `Notification permission: ${ result }` )
    return result

}

/**
 * Send a browser notification
 * @param {Object} params
 * @param {string} params.title - Notification title
 * @param {string} params.body - Notification body text
 * @param {string} [params.icon] - Optional icon URL
 */
export const send_notification = ( { title, body, icon } ) => {

    if( !is_supported() || Notification.permission !== `granted` ) {
        log.debug( `Cannot send notification — permission not granted` )
        return
    }

    try {
        new Notification( title, { body, icon } )
        log.info( `Notification sent: "${ title }"` )
    } catch ( error ) {
        log.error( `Failed to send notification:`, error.message )
    }

}
