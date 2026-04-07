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

    const toggle_notifications = async () => {

        if( !notifications_enabled ) {
            // Enabling — request permission if needed
            const permission = get_permission()
            if( permission === `default` ) await request_permission()
        }

        update_setting( `notifications_enabled`, !notifications_enabled )

    }

    const permission = typeof window !== `undefined` && `Notification` in window
        ? Notification.permission
        : `unavailable`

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
                        Permission: { permission } | { notifications_enabled ? `Enabled` : `Disabled` }
                    </SettingDescription>
                </SettingLabel>
                <Button
                    variant={ notifications_enabled ? `secondary` : `primary` }
                    onClick={ toggle_notifications }
                >
                    { notifications_enabled ? `Disable` : `Enable` }
                </Button>
            </SettingRow>
        </Section>

    </>

}
