import { useState, useCallback } from 'react'
import { request_permission, get_permission } from '../modules/notifications/index.js'

/**
 * Hook for managing browser notification permission
 * @returns {{ permission: string, request: Function }}
 */
export const use_notification_permission = () => {

    const [ permission, set_permission ] = useState( get_permission )

    const request = useCallback( async () => {
        const result = await request_permission()
        set_permission( result )
        return result
    }, [] )

    return { permission, request }

}
