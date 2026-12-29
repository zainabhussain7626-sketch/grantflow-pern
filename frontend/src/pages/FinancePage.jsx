
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';

import {
    fetchExpenses,
    fetchTransfers,
    decide
} from '../features/finance/financeSlice';

import {
    Band,
    Pill,
    Async,
    Empty,
    ListBar,
    Pager
} from '../components/ui';

import { useConfirm } from '../components/ConfirmProvider';
import { money, day } from '../utils/format';

export default function FinancePage() {
    const d = useDispatch();
    const ask = useConfirm();

    const ex = useSelector(s => s.expenses);
    const tr = useSelector(s => s.transfers);

    const [pe, setPe] = useState({
        q: '',
        status: 'pending',
        sort: 'created:desc',
        page: 1
    });

    const [pt, setPt] = useState({
        q: '',
        status: 'pending',
        sort: 'created:desc',
        page: 1
    });

    useEffect(() => {
        d(fetchExpenses(pe));
    }, [pe, d]);

    useEffect(() => {
        d(fetchTransfers(pt));
    }, [pt, d]);

    const go = async (kind, id, decision) => {
        const n = await ask(
            (decision === 'approved' ? 'Approve' : 'Reject') +
                ' this ' + kind + '?',
            decision === 'rejected'
                ? [
                    {
                        name: 'note',
                        label: 'Reason',
                        required: true
                    }
                ]
                : [
                    {
                        name: 'note',
                        label: 'Note (optional)'
                    }
                ]
        );

        if (!n) return;

        await d(
            decide({
                path: `/${kind}s/${id}/decision`,
                decision,
                note: n.note
            })
        );

        d(fetchExpenses(pe));
        d(fetchTransfers(pt));
    };

    const F = [
        {
            key: 'status',
            label: 'Status',
            options: [
                'pending',
                'approved',
                'rejected'
            ]
        }
    ];

    const S = [
        ['created:desc', 'Newest'],
        ['amount:desc', 'Largest amount']
    ];

    const Btns = ({ k, x }) =>
        x.status === 'pending' ? (
            <span className="row">
                <button
                    className="btn sm"
                    onClick={() => go(k, x.id, 'approved')}
                >
                    Approve
                </button>

                <button
                    className="btn alt sm"
                    onClick={() => go(k, x.id, 'rejected')}
                >
                    Reject
                </button>
            </span>
        ) : null;

    return (
        <>
            <Band
                img="analytics"
                title="Finance queue"
                sub="Expense and budget-transfer approvals"
            />

            <div className="pad page">
                <div className="card">
                    <h2>Expense requests</h2>

                    <ListBar
                        params={pe}
                        set={setPe}
                        filters={F}
                        sorts={S}
                    />

                    <Async
                        status={ex.status}
                        count={ex.rows.length}
                        empty={
                            <Empty
                                title="No expenses"
                                text="Nothing matches your filters."
                            />
                        }
                    >
                        <div className="tw">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Proposal</th>
                                        <th>Head</th>
                                        <th>Amount</th>
                                        <th>Description</th>
                                        <th>By</th>
                                        <th>Date</th>
                                        <th>Status</th>
                                        <th />
                                    </tr>
                                </thead>

                                <tbody>
                                    {ex.rows.map(x => (
                                        <tr key={x.id}>
                                            <td>
                                                <Link to={'/proposals/' + x.proposal_id}>
                                                    {x.proposal_title}
                                                </Link>
                                            </td>

                                            <td>{x.head}</td>
                                            <td>{money(x.amount)}</td>
                                            <td>{x.description}</td>
                                            <td>{x.requested_by}</td>
                                            <td>{day(x.created_at)}</td>

                                            <td>
                                                <Pill s={x.status} />
                                            </td>

                                            <td>
                                                <Btns k="expense" x={x} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Async>

                    <Pager
                        meta={ex.meta}
                        params={pe}
                        set={setPe}
                    />
                </div>

                <div className="card">
                    <h2>Budget transfer requests</h2>

                    <ListBar
                        params={pt}
                        set={setPt}
                        filters={F}
                        sorts={S}
                    />

                    <Async
                        status={tr.status}
                        count={tr.rows.length}
                        empty={
                            <Empty
                                title="No transfers"
                                text="Nothing matches your filters."
                            />
                        }
                    >
                        <div className="tw">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Proposal</th>
                                        <th>From</th>
                                        <th>To</th>
                                        <th>Amount</th>
                                        <th>Reason</th>
                                        <th>Status</th>
                                        <th />
                                    </tr>
                                </thead>

                                <tbody>
                                    {tr.rows.map(x => (
                                        <tr key={x.id}>
                                            <td>
                                                <Link to={'/proposals/' + x.proposal_id}>
                                                    {x.proposal_title}
                                                </Link>
                                            </td>

                                            <td>{x.from_head}</td>
                                            <td>{x.to_head}</td>
                                            <td>{money(x.amount)}</td>
                                            <td>{x.reason}</td>

                                            <td>
                                                <Pill s={x.status} />
                                            </td>

                                            <td>
                                                <Btns k="transfer" x={x} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Async>

                    <Pager
                        meta={tr.meta}
                        params={pt}
                        set={setPt}
                    />
                </div>
            </div>
        </>
    );
}
