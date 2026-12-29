
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { fetchAnalytics } from '../features/analytics/analyticsSlice';

import {
    Band,
    Bars,
    Empty,
    Pill,
    Skeleton,
    Err
} from '../components/ui';

import { money } from '../utils/format';
import { download } from '../api/client';
import { notify } from '../features/ui/uiSlice';

export default function AnalyticsPage() {
    const d = useDispatch();

    const u = useSelector(s => s.auth.user);
    const { data: a, status } = useSelector(s => s.analytics);

    useEffect(() => {
        d(fetchAnalytics());
    }, [d]);

    const pc = v => v + '%';

    const can = ['admin', 'finance', 'supervisor'].includes(u.role);

    const dl = async p => {
        try {
            await download('/reports/' + p + '.csv', p + '.csv');
        } catch (e) {
            d(notify(e.message, true));
        }
    };

    return (
        <>
            <Band
                img="analytics"
                title="Analytics and reports"
                sub="Funding, utilization, reviewers, outputs and alerts"
            />

            <div className="pad page">
                {status === 'error' ? (
                    <Err />
                ) : !a ? (
                    <Skeleton />
                ) : (
                    <>
                        {can && (
                            <div className="card">
                                <h3>Downloadable reports (CSV)</h3>

                                <div
                                    className="row"
                                    style={{ justifyContent: 'flex-start' }}
                                >
                                    {[
                                        ['budget-utilization', 'Budget utilization'],
                                        ['funding-by-department', 'Funding by department'],
                                        ['reviewer-workload', 'Reviewer workload'],
                                        ['proposals', 'All proposals']
                                    ].map(r => (
                                        <button
                                            key={r[0]}
                                            className="btn alt sm"
                                            onClick={() => dl(r[0])}
                                        >
                                            {r[1]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="card">
                            <h3>Alerts</h3>

                            {a.alerts.length ? (
                                a.alerts.map((x, i) => (
                                    <div className="ck no" key={i}>
                                        {x.text}{' '}
                                        <Link to={'/proposals/' + x.proposal_id}>
                                            Open
                                        </Link>
                                    </div>
                                ))
                            ) : (
                                <Empty
                                    title="No alerts"
                                    text="No overdue milestones or missing reports."
                                />
                            )}
                        </div>

                        <div className="two">
                            <div className="card">
                                <h3>Funding by department</h3>
                                <Bars rows={a.fundingByDept} />
                            </div>

                            <div className="card">
                                <h3>Funding by research area</h3>
                                <Bars rows={a.fundingByArea} />
                            </div>
                        </div>

                        <div className="two">
                            <div className="card">
                                <h3>Success rate by department</h3>

                                <Bars
                                    fmt={pc}
                                    rows={a.successByDept.map(x => ({
                                        k: x.k + ' (' + x.n + ')',
                                        v: x.rate
                                    }))}
                                />
                            </div>

                            <div className="card">
                                <h3>Success rate by funding call</h3>

                                <Bars
                                    fmt={pc}
                                    rows={a.successByCall.map(x => ({
                                        k: x.k + ' (' + x.n + ')',
                                        v: x.rate
                                    }))}
                                />
                            </div>
                        </div>

                        <div className="card">
                            <h3>Budget utilization and remaining balance</h3>

                            {a.utilization.length ? (
                                <div className="tw">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Grant</th>
                                                <th>Awarded</th>
                                                <th>Released</th>
                                                <th>Spent</th>
                                                <th>Remaining</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {a.utilization.map(x => (
                                                <tr key={x.id}>
                                                    <td>
                                                        <Link to={'/proposals/' + x.id}>
                                                            {x.title}
                                                        </Link>
                                                    </td>

                                                    <td>{money(x.awarded)}</td>
                                                    <td>{money(x.released)}</td>
                                                    <td>{money(x.spent)}</td>
                                                    <td>{money(x.remaining)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <Empty title="No awards yet" text="" />
                            )}
                        </div>

                        <div className="card">
                            <h3>Reviewer workload and turnaround</h3>

                            {a.reviewerWorkload.length ? (
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Reviewer</th>
                                            <th>Assigned</th>
                                            <th>Completed</th>
                                            <th>Avg days</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {a.reviewerWorkload.map(r => (
                                            <tr key={r.name}>
                                                <td>{r.name}</td>
                                                <td>{r.assigned}</td>
                                                <td>{r.done}</td>
                                                <td>{r.avg_days}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <Empty title="No reviews yet" text="" />
                            )}
                        </div>

                        <div className="card">
                            <h3>
                                Research portfolio (grants and their outputs)
                            </h3>

                            {a.portfolio.length ? (
                                a.portfolio.map(g => (
                                    <div className="pt" key={g.id}>
                                        <b>
                                            <Link to={'/proposals/' + g.id}>
                                                {g.title}
                                            </Link>
                                        </b>

                                        <div className="tags">
                                            {g.outputs.length ? (
                                                g.outputs.map((o, i) => (
                                                    <Pill
                                                        key={i}
                                                        s={
                                                            o.type +
                                                            ': ' +
                                                            o.title +
                                                            (o.citations
                                                                ? ' (' +
                                                                  o.citations +
                                                                  ' citations)'
                                                                : '')
                                                        }
                                                    />
                                                ))
                                            ) : (
                                                <span className="small">
                                                    No outputs logged
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <Empty title="No grants yet" text="" />
                            )}
                        </div>

                        <div className="card">
                            <h3>Research outputs by type</h3>

                            <Bars
                                fmt={v => v}
                                rows={a.outputsByType}
                            />
                        </div>
                    </>
                )}
            </div>
        </>
    );
}
