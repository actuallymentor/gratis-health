import { useNavigate } from 'react-router-dom'
import { useQueryParam, StringParam } from 'use-query-params'
import styled from 'styled-components'
import AlertCard from '../molecules/AlertCard.jsx'
import AlertForm from '../molecules/AlertForm.jsx'
import EmptyState from '../atoms/EmptyState.jsx'
import Button from '../atoms/Button.jsx'
import { use_alert_store } from '../../stores/alert_store.js'

const Header = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--space-l);
`

const Title = styled.h2`
    color: var(--color-text);
`

const List = styled.div`
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
`

const FormWrapper = styled.div`
    margin-bottom: var(--space-xl);
`

/**
 * Alerts page — list, create, edit, and manage alerts
 * @param {Object} props
 * @param {boolean} [props.create_mode] - Show creation form
 */
export default function AlertsPage( { create_mode = false } ) {

    const navigate = useNavigate()
    const alerts = use_alert_store( s => s.alerts )
    const evaluations = use_alert_store( s => s.evaluations )
    const toggle_alert = use_alert_store( s => s.toggle_alert )
    const remove_alert = use_alert_store( s => s.remove_alert )

    // Track which alert is being edited via URL query param (?edit=<id>)
    const [ editing_id, set_editing_id ] = useQueryParam( `edit`, StringParam )
    const editing_alert = editing_id ? alerts.find( a => a.id === editing_id ) : null

    return <>

        <Header>
            <Title>Alerts</Title>
            { !create_mode && !editing_id && <Button onClick={ () => navigate( `/alerts/new` ) }>New Alert</Button> }
        </Header>

        { /* Alert creation form */ }
        { create_mode && <FormWrapper>
            <AlertForm />
        </FormWrapper> }

        { /* Alert edit form */ }
        { editing_alert && <FormWrapper>
            <AlertForm
                editing_alert={ editing_alert }
                on_cancel={ () => set_editing_id( undefined ) }
            />
        </FormWrapper> }

        { /* Alert list */ }
        { alerts.length > 0 && <List>
            { alerts.map( alert =>
                <AlertCard
                    key={ alert.id }
                    alert={ alert }
                    evaluation={ evaluations[ alert.id ] }
                    on_toggle={ () => toggle_alert( alert.id ) }
                    on_edit={ () => set_editing_id( alert.id ) }
                    on_delete={ () => remove_alert( alert.id ) }
                />
            ) }
        </List> }

        { /* Empty state */ }
        { !alerts.length && !create_mode && <EmptyState
            title="No alerts yet"
            description="Create an alert to start monitoring your health metrics."
            action_label="Create Alert"
            on_action={ () => navigate( `/alerts/new` ) }
        /> }

    </>

}
