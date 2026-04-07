import { useState, useEffect } from 'react'
import { log } from 'mentie'
import { query_metric_range } from '../modules/storage/indexed_db.js'

/**
 * Hook to query historical metric data from IndexedDB
 * @param {Object} params
 * @param {string} params.provider_id
 * @param {string} params.metric_id
 * @param {number} params.lookback_days
 * @returns {{ data_points: number[], is_loading: boolean, last_synced: number|null }}
 */
export const use_metrics = ( { provider_id, metric_id, lookback_days } ) => {

    const [ data_points, set_data_points ] = useState( [] )
    const [ is_loading, set_is_loading ] = useState( true )
    const [ last_synced, set_last_synced ] = useState( null )

    useEffect( () => {

        if( !provider_id || !metric_id ) return

        let cancelled = false

        const load_data = async () => {

            set_is_loading( true )

            try {

                const end = Date.now()
                const start = end -  lookback_days * 24 * 60 * 60 * 1000 

                const records = await query_metric_range( {
                    provider_id,
                    metric_id,
                    start_timestamp: start,
                    end_timestamp: end,
                } )

                if( !cancelled ) {
                    set_data_points( records.map( r => r.value ) )
                    set_last_synced( records.length ? records[ records.length - 1 ].timestamp : null )
                }

            } catch ( error ) {
                log.error( `Failed to load metric data:`, error.message )
            } finally {
                if( !cancelled ) set_is_loading( false )
            }

        }

        load_data()

        return () => {
            cancelled = true 
        }

    }, [ provider_id, metric_id, lookback_days ] )

    return { data_points, is_loading, last_synced }

}
