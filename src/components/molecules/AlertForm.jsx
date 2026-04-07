import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import toast from 'react-hot-toast'
import Select from '../atoms/Select.jsx'
import TimePicker from '../atoms/TimePicker.jsx'
import Button from '../atoms/Button.jsx'
import { get_all_metrics } from '../../modules/providers/registry.js'
import { use_alert_store } from '../../stores/alert_store.js'
import { use_provider_store } from '../../stores/provider_store.js'
import { request_permission, get_permission } from '../../modules/notifications/index.js'

const Form = styled.form`
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-s);
    padding: var(--space-l);
    background: var(--color-surface);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius-lg);
    font-size: var(--font-size-body);
    line-height: 2.5;
`

const Label = styled.span`
    font-weight: 500;
    color: var(--color-text-muted);
`

const Accent = styled.span`
    font-weight: 600;
    color: var(--color-accent);
`

const SIGMA_OPTIONS = [ 1, 1.5, 2, 2.5, 3, 3.5, 4 ]
const LOOKBACK_OPTIONS = [
    { value: 7, label: `7 days` },
    { value: 14, label: `14 days` },
    { value: 30, label: `30 days` },
    { value: 90, label: `90 days` },
]

/**
 * Sentence-style alert creation form
 */
export default function AlertForm() {

    const navigate = useNavigate()
    const add_alert = use_alert_store( s => s.add_alert )
    const providers = use_provider_store( s => s.providers )

    // Get metrics only from connected providers
    const all_metrics = get_all_metrics()
    const connected_metrics = all_metrics.filter( m => providers[ m.provider_id ]?.connected )

    // Form state
    const [ metric_key, set_metric_key ] = useState( `` )
    const [ threshold_sigma, set_threshold_sigma ] = useState( 2 )
    const [ lookback_days, set_lookback_days ] = useState( 7 )
    const [ check_time, set_check_time ] = useState( `09:00` )

    const create_alert = async ( e ) => {
        e.preventDefault()

        if( !metric_key ) {
            toast.error( `Please select a metric` )
            return
        }

        // Parse the compound metric key (provider_id:metric_id)
        const [ provider_id, metric_id ] = metric_key.split( `:` )

        // Request notification permission on first alert
        if( get_permission() === `default` ) await request_permission()

        add_alert( {
            provider_id,
            metric_id,
            threshold_sigma: Number( threshold_sigma ),
            lookback_days: Number( lookback_days ),
            check_time,
        } )

        toast.success( `Alert created` )
        navigate( `/alerts` )

    }

    if( !connected_metrics.length ) {
        return <Form>
            <Label>Connect a wearable in Settings to create alerts.</Label>
        </Form>
    }

    return <Form onSubmit={ create_alert }>

        <Accent>If</Accent>

        <Select value={ metric_key } onChange={ e => set_metric_key( e.target.value ) }>
            <option value="">Select metric...</option>
            { connected_metrics.map( m =>
                <option key={ `${ m.provider_id }:${ m.id }` } value={ `${ m.provider_id }:${ m.id }` }>
                    { m.label } ({ m.provider_name })
                </option>
            ) }
        </Select>

        <Label>is more than</Label>

        <Select value={ threshold_sigma } onChange={ e => set_threshold_sigma( e.target.value ) }>
            { SIGMA_OPTIONS.map( s =>
                <option key={ s } value={ s }>{ s }&sigma;</option>
            ) }
        </Select>

        <Label>standard deviations from its mean over the past</Label>

        <Select value={ lookback_days } onChange={ e => set_lookback_days( e.target.value ) }>
            { LOOKBACK_OPTIONS.map( o =>
                <option key={ o.value } value={ o.value }>{ o.label }</option>
            ) }
        </Select>

        <Label>, check at</Label>

        <TimePicker value={ check_time } onChange={ e => set_check_time( e.target.value ) } />

        <Label>and notify me.</Label>

        <Button type="submit">Create Alert</Button>

    </Form>

}
