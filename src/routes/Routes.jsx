import { Routes, Route, Navigate } from 'react-router-dom'
import DashboardPage from '../components/pages/DashboardPage.jsx'
import AlertsPage from '../components/pages/AlertsPage.jsx'
import SettingsPage from '../components/pages/SettingsPage.jsx'
import OAuthCallbackHandler from '../components/pages/OAuthCallbackHandler.jsx'

export default function AppRoutes() {

    return <Routes>
        <Route path="/" element={ <DashboardPage /> } />
        <Route path="/alerts" element={ <AlertsPage /> } />
        <Route path="/alerts/new" element={ <AlertsPage create_mode /> } />
        <Route path="/settings" element={ <SettingsPage /> } />
        <Route path="/settings/connect/:provider_id" element={ <OAuthCallbackHandler /> } />
        <Route path="*" element={ <Navigate to="/" replace /> } />
    </Routes>

}
