
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';

import {
    fetchNotifications,
    markRead,
    markAll
} from '../features/notifications/notificationsSlice';

import {
    Band,
    Async,
    Empty,
    Pager
} from '../components/ui';

import { stamp } from '../utils/format';

export default function NotificationsPage() {
    const d = useDispatch();
    const nav = useNavigate();

    const { rows, meta, status } = useSelector(s => s.notifications);

    const [params, set] = useState({
        page: 1,
        unread: ''
    });

    useEffect(() => {
        d(fetchNotifications(params));
    }, [params, d]);

    return (
        <>
            <Band
                img="audit"
                title="Notification center"
                sub="Approvals, decisions and reminders"
            />

            <div className="pad page">
                <div className="card">
                    <div className="row">
                        <label className="small">
                            <input
                                type="checkbox"
                                style={{ width: 'auto' }}
                                checked={!!params.unread}
                                onChange={e =>
                                    set({
                                        page: 1,
                                        unread: e.target.checked ? 'true' : ''
                                    })
                                }
                            />
                            Unread only
                        </label>

                        <button
                            className="btn alt sm"
                            onClick={() =>
                                d(markAll()).then(() =>
                                    d(fetchNotifications(params))
                                )
                            }
                        >
                            Mark all as read
                        </button>
                    </div>

                    <Async
                        status={status}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No notifications"
                                text="You will see approvals, decisions and reminders here."
                            />
                        }
                    >
                        {rows.map(n => (
                            <div
                                key={n.id}
                                className={'nrow ' + (n.is_read ? '' : 'unread')}
                            >
                                <div>
                                    <b>{n.title}</b>

                                    <div>{n.body}</div>

                                    <div className="small">
                                        {stamp(n.created_at)}
                                    </div>
                                </div>

                                <span className="row">
                                    {n.link && (
                                        <button
                                            className="btn alt sm"
                                            onClick={() => {
                                                d(markRead(n.id));
                                                nav(n.link);
                                            }}
                                        >
                                            Open
                                        </button>
                                    )}

                                    {!n.is_read && (
                                        <button
                                            className="btn alt sm"
                                            onClick={() => d(markRead(n.id))}
                                        >
                                            Mark read
                                        </button>
                                    )}
                                </span>
                            </div>
                        ))}
                    </Async>

                    <Pager
                        meta={meta}
                        params={params}
                        set={set}
                    />
                </div>
            </div>
        </>
    );
}
