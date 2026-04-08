import styled from 'styled-components'
import StatusDot from '../atoms/StatusDot.jsx'
import Button from '../atoms/Button.jsx'
import { get_all_metrics } from '../../modules/providers/registry.js'

const Card = styled.div`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-m);
    padding: var(--space-m) var(--space-l);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    opacity: ${ ( { $disabled } ) => $disabled ? 0.5 : 1 };
    transition: opacity 0.2s ease-out;
`

const Sentence = styled.p`
    flex: 1;
    min-width: 200px;
    color: var(--color-text);
    line-height: 1.5;

    strong {
        color: var(--color-accent);
    }
`

const Actions = styled.div`
    display: flex;
    align-items: center;
    gap: var(--space-s);
    flex-shrink: 0;
    margin-left: auto;
`

const ToggleButton = styled.button`
    width: 44px;
    height: 44px;
    border: none;
    background: transparent;
    position: relative;
    cursor: pointer;

    /* Visible toggle track — centered vertically within the 44px touch target */
    &::before {
        content: '';
        position: absolute;
        top: 50%;
        left: 0;
        transform: translateY(-50%);
        width: 44px;
        height: 24px;
        border-radius: 12px;
        background: ${ ( { $active } ) => $active ? `var(--color-accent)` : `var(--color-border)` };
        transition: background 0.2s ease-out;
    }

    /* Toggle knob */
    &::after {
        content: '';
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        left: ${ ( { $active } ) => $active ? `23px` : `3px` };
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: white;
        transition: left 0.2s ease-out;
    }
`

const LOOKBACK_LABELS = {
    7: `7 days`,
    14: `14 days`,
    30: `30 days`,
    90: `90 days`,
}

/**
 * Alert list item displaying the alert as a readable sentence
 * @param {Object} props
 * @param {Object} props.alert - Alert definition
 * @param {Object} [props.evaluation] - Current evaluation result
 * @param {Function} props.on_toggle - Toggle enabled state
 * @param {Function} props.on_edit - Edit the alert
 * @param {Function} props.on_delete - Delete the alert
 */
export default function AlertCard( { alert, evaluation, on_toggle, on_edit, on_delete } ) {

    const all_metrics = get_all_metrics()
    const metric = all_metrics.find( m => m.id === alert.metric_id && m.provider_id === alert.provider_id )
    const metric_label = metric ? `${ metric.label } (${ metric.provider_name })` : alert.metric_id
    const lookback_label = LOOKBACK_LABELS[ alert.lookback_days ] || `${ alert.lookback_days } days`

    return <Card $disabled={ !alert.enabled }>

        <StatusDot status={ evaluation?.status || `grey` } size={ 12 } />

        <Sentence>
            If <strong>{ metric_label }</strong> is more than <strong>{ alert.threshold_sigma }&sigma;</strong> from
            its mean over the past <strong>{ lookback_label }</strong>, check
            at <strong>{ alert.check_time }</strong> and notify me.
        </Sentence>

        <Actions>
            <ToggleButton $active={ alert.enabled } onClick={ on_toggle } title="Toggle alert" />
            <Button variant="ghost" onClick={ on_edit } title="Edit alert">&#9998;</Button>
            <Button variant="ghost" onClick={ on_delete } title="Delete alert">&times;</Button>
        </Actions>

    </Card>

}
