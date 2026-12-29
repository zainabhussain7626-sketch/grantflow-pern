
import { useEffect, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';

import { fetchProposals } from '../features/proposals/proposalsSlice';

import {
    Band,
    Async,
    Empty,
    ListBar,
    Pager
} from '../components/ui';

import ProposalTable from '../features/proposals/ProposalTable';

export default function ProposalsPage() {
    const d = useDispatch();

    const u = useSelector(s => s.auth.user);

    const {
        rows,
        meta,
        status,
        error
    } = useSelector(s => s.proposalList);

    const [params, set] = useState({
        q: '',
        status: '',
        sort: 'created:desc',
        page: 1,
        archived: ''
    });

    useEffect(() => {
        d(fetchProposals(params));
    }, [params, d]);

    return (
        <>
            <Band
                img="proposals"
                title="Proposals"
                sub="Drafts, reviews, awards and closed grants"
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
                                    'draft',
                                    'pending_approval',
                                    'in_review',
                                    'revision_requested',
                                    'awarded',
                                    'rejected',
                                    'closed'
                                ]
                            }
                        ]}
                        sorts={[
                            ['created:desc', 'Newest'],
                            ['created:asc', 'Oldest'],
                            ['title:asc', 'Title A-Z'],
                            ['budget:desc', 'Largest budget'],
                            ['status:asc', 'Status']
                        ]}
                    />

                    {u.role === 'admin' && (
                        <label className="small">
                            <input
                                type="checkbox"
                                style={{ width: 'auto' }}
                                checked={!!params.archived}
                                onChange={e =>
                                    set({
                                        ...params,
                                        archived: e.target.checked ? 'true' : '',
                                        page: 1
                                    })
                                }
                            />
                            Show archived proposals
                        </label>
                    )}

                    <Async
                        status={status}
                        error={error}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No proposals found"
                                text={
                                    u.role === 'researcher'
                                        ? 'Start one from a funding call.'
                                        : 'Nothing matches your filters.'
                                }
                            />
                        }
                    >
                        <ProposalTable rows={rows} />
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
