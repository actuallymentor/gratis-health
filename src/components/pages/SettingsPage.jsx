import styled from 'styled-components'
import ProviderCard from '../molecules/ProviderCard.jsx'
import Button from '../atoms/Button.jsx'
import { get_all_providers } from '../../modules/providers/registry.js'
import { use_settings_store } from '../../stores/settings_store.js'
import { request_permission, get_permission } from '../../modules/notifications/index.js'

const Section = styled.section`
    margin-bottom: var(--space-2xl);
`

const SectionTitle = styled.h2`
    color: var(--color-text);
    margin-bottom: var(--space-m);
`

const ProviderList = styled.div`
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
`

const SettingRow = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-m) var(--space-l);
    background: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
`

const SettingLabel = styled.div`
    display: flex;
    flex-direction: column;
    gap: var(--space-xs);
`

const SettingName = styled.span`
    font-weight: 500;
`

const SettingDescription = styled.span`
    font-size: var(--font-size-small);
    color: var(--color-text-muted);
`

/**
 * Settings page — manage provider connections and notification preferences
 */
export default function SettingsPage() {

    const all_providers = get_all_providers()
    const notifications_enabled = use_settings_store( s => s.notifications_enabled )
    const update_setting = use_settings_store( s => s.update_setting )

    const permission = get_permission()

    const toggle_notifications = async () => {

        if( !notifications_enabled ) {
            // Re-read permission in case it changed since render
            const current_permission = get_permission()

            // Request permission if not yet decided
            if( current_permission === `default` ) await request_permission()

            // If permission was denied, user must fix it in browser settings
            if( current_permission === `denied` ) return
        }

        update_setting( `notifications_enabled`, !notifications_enabled )

    }

    return <>

        { /* Wearable providers section */ }
        <Section>
            <SectionTitle>Wearable Devices</SectionTitle>
            <ProviderList>
                { all_providers.map( provider =>
                    <ProviderCard key={ provider.id } provider={ provider } />
                ) }
            </ProviderList>
        </Section>

        { /* Notification settings section */ }
        <Section>
            <SectionTitle>Notifications</SectionTitle>

            <SettingRow>
                <SettingLabel>
                    <SettingName>Browser Notifications</SettingName>
                    <SettingDescription>
                        { permission === `denied`
                            ? `Permission blocked \u2014 enable notifications in your browser settings to use this feature.`
                            : <>Permission: { permission } | { notifications_enabled ? `Enabled` : `Disabled` }</> }
                    </SettingDescription>
                </SettingLabel>
                <Button
                    variant={ notifications_enabled ? `secondary` : `primary` }
                    onClick={ toggle_notifications }
                    disabled={ permission === `denied` && !notifications_enabled }
                >
                    { notifications_enabled ? `Disable` : `Enable` }
                </Button>
            </SettingRow>
        </Section>

    </>

}
