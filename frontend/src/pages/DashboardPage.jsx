
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { fetchDashboard } from '../features/analytics/analyticsSlice';

import {
    Band,
    Stat,
    Bars,
    Empty,
    Skeleton,
    Err
} from '../components/ui';

import { money } from '../utils/format';

export default function DashboardPage() {
    const d = useDispatch();

    const u = useSelector(s => s.auth.user);

    const {
        dashboard: a,
        dashStatus: st
    } = useSelector(s => s.analytics);

    useEffect(() => {
        d(fetchDashboard());
    }, [d]);

    return (
        <>
            <Band
                img="hero"
                title={'Good to see you, ' + u.name.split(' ')[0]}
                sub={'Your ' + u.role + ' dashboard'}
            />

            <div className="pad page">
                {st === 'error' ? (
                    <Err />
                ) : !a ? (
                    <Skeleton />
                ) : (
                    <>
                        <div className="grid">
                            {a.kpis.map(k => (
                                <Stat
                                    key={k.label}
                                    n={
                                        k.fmt === 'money'
                                            ? money(k.value)
                                            : k.value
                                    }
                                    l={k.label}
                                />
                            ))}
                        </div>

                        <div className="card">
                            <h2>Pending actions</h2>

                            {a.pending.length ? (
                                a.pending.map((p, i) => (
                                    <div className="ck no" key={i}>
                                        <Link to={p.link}>
                                            {p.text}
                                        </Link>
                                    </div>
                                ))
                            ) : (
                                <Empty
                                    title="You are all caught up"
                                    text="Nothing needs your attention right now."
                                />
                            )}
                        </div>

                        <div className="two">
                            {Object.entries(a.charts).map(([k, rows]) => (
                                <div className="card" key={k}>
                                    <h3>
                                        {{
                                            statusDistribution: 'By status',
                                            fundingByDepartment:
                                                'Funding by department',
                                            monthlySubmissions:
                                                'Submissions by month',
                                            spendByHead:
                                                'Approved spending by budget head'
                                        }[k] || k}
                                    </h3>

                                    <Bars
                                        rows={rows}
                                        fmt={
                                            k === 'fundingByDepartment' ||
                                            k === 'spendByHead'
                                                ? money
                                                : v => v
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}
