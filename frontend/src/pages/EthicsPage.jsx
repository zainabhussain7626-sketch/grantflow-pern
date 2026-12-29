
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import { fetchEthics } from '../features/finance/financeSlice';

import {
    Band,
    Pill,
    Async,
    Empty,
    Pager,
    ListBar
} from '../components/ui';

import { day } from '../utils/format';

export default function EthicsPage() {
    const d = useDispatch();

    const { rows, meta, status } = useSelector(s => s.ethicsQueue);

    const [params, set] = useState({
        q: '',
        status: 'submitted',
        risk_category: '',
        sort: 'created:desc',
        page: 1
    });

    useEffect(() => {
        d(fetchEthics(params));
    }, [params, d]);

    return (
        <>
            <Band
                img="proposals"
                title="Ethics queue"
                sub="Applications waiting for an ethics decision"
            />

            <div className="pad page">
                <div className="card">
                    <ListBar
                        params={params}
                        set={set}
                        filters={[
                            {
                                key: 'status',
                                label: 'Status',
                                options: [
                                    'submitted',
                                    'approved',
                                    'conditional',
                                    'revision_requested',
                                    'rejected'
                                ]
                            },
                            {
                                key: 'risk_category',
                                label: 'Risk',
                                options: [
                                    'minimal',
                                    'low',
                                    'moderate',
                                    'high'
                                ]
                            }
                        ]}
                        sorts={[
                            ['created:desc', 'Newest'],
                            ['risk:desc', 'Risk']
                        ]}
                    />

                    <Async
                        status={status}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No ethics applications"
                                text="Nothing matches your filters."
                            />
                        }
                    >
                        <div className="tw">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Proposal</th>
                                        <th>Applicant</th>
                                        <th>Risk</th>
                                        <th>Status</th>
                                        <th>Submitted</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.map(x => (
                                        <tr key={x.id}>
                                            <td>
                                                <Link to={'/proposals/' + x.proposal_id}>
                                                    {x.proposal_title}
                                                </Link>
                                            </td>

                                            <td>{x.applicant}</td>
                                            <td>{x.risk_category}</td>

                                            <td>
                                                <Pill s={x.status} />
                                            </td>

                                            <td>{day(x.created_at)}</td>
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

                    <p className="small">
                        Open a proposal and use its Ethics tab to record the decision.
                    </p>
                </div>
            </div>
        </>
    );
}
