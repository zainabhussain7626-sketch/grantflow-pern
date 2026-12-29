
import { useEffect } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';

import { logout } from '../features/auth/authSlice';
import { fetchUnread } from '../features/notifications/notificationsSlice';

const NAV = [
    ['/', 'Overview'],
    ['/calls', 'Funding calls'],
    ['/proposals', 'Proposals'],
    ['/finance', 'Finance queue', ['finance', 'admin']],
    ['/ethics', 'Ethics queue', ['ethics', 'admin']],
    ['/analytics', 'Analytics', ['admin', 'supervisor', 'finance', 'ethics']],
    ['/audit', 'Audit log', ['admin', 'finance']],
    ['/admin', 'Administration', ['admin']],
    ['/notifications', 'Notifications']
];

export default function Layout() {
    const d = useDispatch();

    const u = useSelector(s => s.auth.user);
    const unread = useSelector(s => s.notifications.unread);

    useEffect(() => {
        d(fetchUnread());

        const t = setInterval(() => d(fetchUnread()), 30000);

        return () => clearInterval(t);
    }, [d]);

    return (
        <div className="shell">
            <nav className="side" aria-label="Main">
                <div className="brand">
                    GrantFlow
                </div>

                {NAV
                    .filter(n => !n[2] || n[2].includes(u.role))
                    .map(n => (
                        <NavLink
                            key={n[0]}
                            to={n[0]}
                            end={n[0] === '/'}
                        >
                            {n[1]}

                            {n[0] === '/notifications' && unread > 0 && (
                                <span className="badge">
                                    {unread}
                                </span>
                            )}
                        </NavLink>
                    ))}

                <div className="who">
                    {u.name}
                    <br />
                    {u.role}
                    <br />

                    <button
                        className="btn alt sm"
                        onClick={() => d(logout())}
                    >
                        Sign out
                    </button>
                </div>
            </nav>

            <main id="main">
                <Outlet />
            </main>
        </div>
    );
}
