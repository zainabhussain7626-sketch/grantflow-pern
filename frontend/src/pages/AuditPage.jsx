
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { fetchAudit } from '../features/analytics/analyticsSlice';

import {
    Band,
    Async,
    Empty,
    Pager,
    ListBar
} from '../components/ui';

import { stamp } from '../utils/format';

export default function AuditPage() {
    const d = useDispatch();

    const { rows, meta, status, error } = useSelector(s => s.audit);

    const [params, set] = useState({
        q: '',
        entity_type: '',
        from: '',
        to: '',
        sort: 'created:desc',
        page: 1
    });

    useEffect(() => {
        d(fetchAudit(params));
    }, [params, d]);

    return (
        <>
            <Band
                img="audit"
                title="Audit log"
                sub="Review scores, approvals and financial changes. Append-only."
            />

            <div className="pad page">
                <div className="card">
                    <ListBar
                        params={params}
                        set={set}
                        filters={[
                            {
                                key: 'entity_type',
                                label: 'Record',
                                options: [
                                    'proposal',
                                    'funding_call',
                                    'user',
                                    'department',
                                    'template'
                                ]
                            }
                        ]}
                    />

                    <div className="bar-top">
                        <label>
                            From
                            <input
                                type="date"
                                value={params.from}
                                onChange={e =>
                                    set({
                                        ...params,
                                        from: e.target.value,
                                        page: 1
                                    })
                                }
                            />
                        </label>

                        <label>
                            To
                            <input
                                type="date"
                                value={params.to}
                                onChange={e =>
                                    set({
                                        ...params,
                                        to: e.target.value,
                                        page: 1
                                    })
                                }
                            />
                        </label>
                    </div>

                    <Async
                        status={status}
                        error={error}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No log entries"
                                text="Nothing matches your filters."
                            />
                        }
                    >
                        <div className="tw">
                            <table>
                                <thead>
                                    <tr>
                                        <th>When</th>
                                        <th>Who</th>
                                        <th>Action</th>
                                        <th>Record</th>
                                        <th>Details</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.map(x => (
                                        <tr key={x.id}>
                                            <td>{stamp(x.created_at)}</td>
                                            <td>{x.user_label}</td>
                                            <td>{x.action}</td>

                                            <td>
                                                {x.entity_type} #{x.entity_id}
                                            </td>

                                            <td className="small">
                                                {JSON.stringify(x.details)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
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
