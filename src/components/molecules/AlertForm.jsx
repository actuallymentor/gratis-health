import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled from 'styled-components'
import toast from 'react-hot-toast'
import Select from '../atoms/Select.jsx'
import Input from '../atoms/Input.jsx'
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

const CustomLookbackInput = styled( Input )`
    width: 80px;
`

const SIGMA_OPTIONS = [ 1, 1.5, 2, 2.5, 3, 3.5, 4 ]
const LOOKBACK_OPTIONS = [
    { value: 7, label: `7 days` },
    { value: 14, label: `14 days` },
    { value: 30, label: `30 days` },
    { value: 90, label: `90 days` },
    { value: `custom`, label: `Custom...` },
]

/**
 * Sentence-style alert creation/edit form
 * @param {Object} [props]
 * @param {Object} [props.editing_alert] - Alert to edit (null for create mode)
 * @param {Function} [props.on_cancel] - Cancel editing callback
 */
export default function AlertForm( { editing_alert = null, on_cancel } ) {

    const navigate = useNavigate()
    const add_alert = use_alert_store( s => s.add_alert )
    const update_alert = use_alert_store( s => s.update_alert )
    const providers = use_provider_store( s => s.providers )

    // Get metrics only from connected providers
    const all_metrics = get_all_metrics()
    const connected_metrics = all_metrics.filter( m => providers[ m.provider_id ]?.connected )

    const is_edit = !!editing_alert
    const preset_lookbacks = [ 7, 14, 30, 90 ]
    const initial_is_custom = editing_alert ? !preset_lookbacks.includes( editing_alert.lookback_days ) : false

    // Form state — pre-fill from editing_alert when editing
    const [ metric_key, set_metric_key ] = useState(
        editing_alert ? `${ editing_alert.provider_id }:${ editing_alert.metric_id }` : ``
    )
    const [ threshold_sigma, set_threshold_sigma ] = useState( editing_alert?.threshold_sigma ?? 2 )
    const [ lookback_days, set_lookback_days ] = useState(
        initial_is_custom ? 7 :  editing_alert?.lookback_days ?? 7 
    )
    const [ custom_lookback, set_custom_lookback ] = useState(
        initial_is_custom ? String( editing_alert.lookback_days ) : ``
    )
    const [ is_custom_lookback, set_is_custom_lookback ] = useState( initial_is_custom )
    const [ check_time, set_check_time ] = useState( editing_alert?.check_time ?? `09:00` )

    // Switch between preset and custom lookback
    const change_lookback = ( e ) => {
        if( e.target.value === `custom` ) {
            set_is_custom_lookback( true )
        } else {
            set_is_custom_lookback( false )
            set_lookback_days( e.target.value )
        }
    }

    const save_alert = async ( e ) => {
        e.preventDefault()

        if( !metric_key ) {
            toast.error( `Please select a metric` )
            return
        }

        // Parse the compound metric key (provider_id:metric_id)
        const [ provider_id, metric_id ] = metric_key.split( `:` )

        // Request notification permission on first alert
        if( get_permission() === `default` ) await request_permission()

        const effective_lookback = is_custom_lookback ? Number( custom_lookback ) : Number( lookback_days )
        if( !effective_lookback || effective_lookback < 1 ) {
            toast.error( `Please enter a valid lookback period` )
            return
        }

        if( is_edit ) {
            update_alert( editing_alert.id, {
                provider_id,
                metric_id,
                threshold_sigma: Number( threshold_sigma ),
                lookback_days: effective_lookback,
                check_time,
            } )
            toast.success( `Alert updated` )
            if( on_cancel ) on_cancel()
        } else {
            add_alert( {
                provider_id,
                metric_id,
                threshold_sigma: Number( threshold_sigma ),
                lookback_days: effective_lookback,
                check_time,
            } )
            toast.success( `Alert created` )
            navigate( `/alerts` )
        }

    }

    if( !connected_metrics.length ) {
        return <Form>
            <Label>Connect a wearable in Settings to create alerts.</Label>
        </Form>
    }

    return <Form onSubmit={ save_alert }>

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

        <Select value={ is_custom_lookback ? `custom` : lookback_days } onChange={ change_lookback }>
            { LOOKBACK_OPTIONS.map( o =>
                <option key={ o.value } value={ o.value }>{ o.label }</option>
            ) }
        </Select>

        { is_custom_lookback && <CustomLookbackInput
            type="number"
            min={ 1 }
            max={ 365 }
            value={ custom_lookback }
            onChange={ e => set_custom_lookback( e.target.value ) }
            placeholder="days"
        /> }

        { is_custom_lookback && <Label>days</Label> }

        <Label>, check at</Label>

        <TimePicker value={ check_time } onChange={ e => set_check_time( e.target.value ) } />

        <Label>and notify me.</Label>

        <Button type="submit">{ is_edit ? `Save` : `Create Alert` }</Button>
        { is_edit && <Button type="button" variant="ghost" onClick={ on_cancel }>Cancel</Button> }

    </Form>

}
