
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Routes,
    Route,
    Navigate
} from 'react-router-dom';

import {
    fetchMe,
    logout
} from './features/auth/authSlice';

import Layout from './components/Layout';
import Toasts from './components/Toasts';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import CallsPage from './pages/CallsPage';
import ProposalsPage from './pages/ProposalsPage';
import ProposalDetailPage from './pages/ProposalDetailPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AuditPage from './pages/AuditPage';
import NotificationsPage from './pages/NotificationsPage';
import FinancePage from './pages/FinancePage';
import EthicsPage from './pages/EthicsPage';
import AdminPage from './pages/AdminPage';

// Route guard: only the listed roles can open a page; others are sent back to the overview.
const Guard = ({ roles, children }) => {
    const u = useSelector(s => s.auth.user);

    return roles.includes(u.role)
        ? children
        : <Navigate to="/" replace />;
};

export default function App() {
    const d = useDispatch();

    const {
        user,
        status
    } = useSelector(s => s.auth);

    useEffect(() => {
        d(fetchMe());

        const f = () => d(logout());

        window.addEventListener('gf-logout', f);

        return () => window.removeEventListener('gf-logout', f);
    }, [d]);

    if (status === 'loading') {
        return (
            <div className="pad">
                <div className="skel" />
                <div className="skel" />
            </div>
        );
    }

    return (
        <>
            <Routes>
                {!user ? (
                    <>
                        <Route
                            path="/login"
                            element={<LoginPage />}
                        />

                        <Route
                            path="*"
                            element={<Navigate to="/login" replace />}
                        />
                    </>
                ) : (
                    <Route element={<Layout />}>
                        <Route
                            index
                            element={<DashboardPage />}
                        />

                        <Route
                            path="calls"
                            element={<CallsPage />}
                        />

                        <Route
                            path="proposals"
                            element={<ProposalsPage />}
                        />

                        <Route
                            path="proposals/:id"
                            element={<ProposalDetailPage />}
                        />

                        <Route
                            path="notifications"
                            element={<NotificationsPage />}
                        />

                        <Route
                            path="finance"
                            element={
                                <Guard roles={['finance', 'admin']}>
                                    <FinancePage />
                                </Guard>
                            }
                        />

                        <Route
                            path="ethics"
                            element={
                                <Guard roles={['ethics', 'admin']}>
                                    <EthicsPage />
                                </Guard>
                            }
                        />

                        <Route
                            path="analytics"
                            element={
                                <Guard
                                    roles={[
                                        'admin',
                                        'supervisor',
                                        'finance',
                                        'ethics'
                                    ]}
                                >
                                    <AnalyticsPage />
                                </Guard>
                            }
                        />

                        <Route
                            path="audit"
                            element={
                                <Guard roles={['admin', 'finance']}>
                                    <AuditPage />
                                </Guard>
                            }
                        />

                        <Route
                            path="admin"
                            element={
                                <Guard roles={['admin']}>
                                    <AdminPage />
                                </Guard>
                            }
                        />

                        <Route
                            path="*"
                            element={<Navigate to="/" replace />}
                        />
                    </Route>
                )}
            </Routes>

            <Toasts />
        </>
    );
}
