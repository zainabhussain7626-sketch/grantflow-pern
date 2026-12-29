
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
    fetchCalls,
    createCall,
    callAction
} from '../features/calls/callsSlice';

import { createProposal } from '../features/proposals/proposalsSlice';
import { fetchMeta } from '../features/admin/adminSlice';

import {
    Band,
    Pill,
    Empty,
    Async,
    ListBar,
    Pager
} from '../components/ui';

import { useConfirm } from '../components/ConfirmProvider';
import { useNavigate } from 'react-router-dom';
import { money, day } from '../utils/format';

export default function CallsPage() {
    const d = useDispatch();
    const nav = useNavigate();
    const ask = useConfirm();

    const u = useSelector(s => s.auth.user);
    const { rows, meta, status, error } = useSelector(s => s.calls);
    const tpl = useSelector(s => s.meta.templates);

    const [params, set] = useState({
        q: '',
        status: '',
        sort: 'deadline:asc',
        page: 1,
        archived: ''
    });

    const load = () => d(fetchCalls(params));

    useEffect(() => {
        load();
    }, [params]);

    useEffect(() => {
        d(fetchMeta());
    }, [d]); // eslint-disable-line

    const add = async e => {
        e.preventDefault();

        const f = e.target;

        const r = await d(
            createCall(Object.fromEntries(new FormData(f)))
        );

        if (!r.error) {
            f.reset();
            load();
        }
    };

    const start = async c => {
        const t = await ask(
            'Start a proposal for "' + c.title + '"?',
            [
                {
                    name: 'title',
                    label: 'Working title (5+ characters)',
                    required: true
                }
            ]
        );

        if (!t) return;

        const r = await d(
            createProposal({
                call_id: c.id,
                title: t.title
            })
        );

        if (!r.error) {
            nav('/proposals/' + r.payload.id);
        }
    };

    const arch = async (c, restore) => {
        if (
            await ask(
                restore
                    ? 'Restore this call?'
                    : 'Archive "' +
                      c.title +
                      '"? It will no longer accept proposals.'
            )
        ) {
            await d(
                callAction({
                    id: c.id,
                    method: restore ? 'POST' : 'DELETE',
                    path: restore ? '/restore' : ''
                })
            );

            load();
        }
    };

    return (
        <>
            <Band
                img="calls"
                title="Funding calls"
                sub="Eligibility, ceilings, deadlines and required documents"
            />

            <div className="pad page">
                {u.role === 'admin' && (
                    <details className="card">
                        <summary>
                            <b>Create a funding call</b>
                        </summary>

                        <form onSubmit={add}>
                            <div className="two">
                                <label>
                                    Title
                                    <input
                                        name="title"
                                        required
                                        minLength={3}
                                    />
                                </label>

                                <label>
                                    Research area
                                    <input name="research_area" />
                                </label>

                                <label>
                                    Budget ceiling ($)
                                    <input
                                        name="budget_ceiling"
                                        type="number"
                                        min="1"
                                        required
                                    />
                                </label>

                                <label>
                                    Deadline
                                    <input
                                        name="deadline"
                                        type="date"
                                        required
                                    />
                                </label>
                            </div>

                            <label>
                                Description
                                <textarea name="description" />
                            </label>

                            <label>
                                Eligibility
                                <input name="eligibility" />
                            </label>

                            <label>
                                Required documents (comma separated)
                                <input
                                    name="required_documents"
                                    placeholder="CV, Quotation"
                                />
                            </label>

                            <label>
                                Evaluation criteria (comma separated)
                                <input
                                    name="criteria"
                                    defaultValue="Novelty,Feasibility,Impact,Value for money"
                                />
                            </label>

                            <div className="two">
                                <label>
                                    Review mode
                                    <select name="review_mode">
                                        <option value="identified">
                                            Identified
                                        </option>
                                        <option value="blind">
                                            Blind
                                        </option>
                                    </select>
                                </label>

                                <label>
                                    Proposal template
                                    <select name="template_id">
                                        <option value="">Default</option>

                                        {tpl.map(t => (
                                            <option key={t.id} value={t.id}>
                                                {t.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>

                            <p>
                                <button className="btn">
                                    Publish call
                                </button>
                            </p>
                        </form>
                    </details>
                )}

                <div className="card">
                    <ListBar
                        params={params}
                        set={set}
                        filters={[
                            {
                                key: 'status',
                                label: 'Status',
                                options: ['open', 'closed']
                            }
                        ]}
                        sorts={[
                            ['deadline:asc', 'Deadline (soonest)'],
                            ['deadline:desc', 'Deadline (latest)'],
                            ['title:asc', 'Title A-Z'],
                            ['ceiling:desc', 'Largest ceiling']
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
                                        archived: e.target.checked
                                            ? 'true'
                                            : '',
                                        page: 1
                                    })
                                }
                            />

                            Show archived calls
                        </label>
                    )}

                    <Async
                        status={status}
                        error={error}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No funding calls found"
                                text="Try a different search or filter."
                            />
                        }
                    >
                        <div
                            className="grid"
                            style={{
                                gridTemplateColumns:
                                    'repeat(auto-fit,minmax(300px,1fr))'
                            }}
                        >
                            {rows.map(c => (
                                <article className="card" key={c.id}>
                                    <div className="row">
                                        <h3>{c.title}</h3>
                                        <Pill s={c.review_mode} />
                                    </div>

                                    <p>{c.description}</p>

                                    <p>
                                        <b>
                                            Up to {money(c.budget_ceiling)}
                                        </b>
                                        {' · '}
                                        {c.research_area}
                                        <br />
                                        Closes {day(c.deadline)}
                                        {' · '}
                                        <Pill s={c.status} />
                                        <br />
                                        Eligible: {c.eligibility}
                                        <br />
                                        Needs:{' '}
                                        {c.required_documents.join(', ') ||
                                            'none'}
                                        <br />
                                        <span className="small">
                                            {c.submissions} submitted
                                        </span>
                                    </p>

                                    <div
                                        className="row"
                                        style={{
                                            justifyContent: 'flex-start'
                                        }}
                                    >
                                        {u.role === 'researcher' &&
                                            c.status === 'open' && (
                                                <button
                                                    className="btn"
                                                    onClick={() => start(c)}
                                                >
                                                    Start proposal
                                                </button>
                                            )}

                                        {u.role === 'admin' &&
                                            (params.archived ? (
                                                <button
                                                    className="btn alt sm"
                                                    onClick={() =>
                                                        arch(c, true)
                                                    }
                                                >
                                                    Restore
                                                </button>
                                            ) : (
                                                <>
                                                    <button
                                                        className="btn alt sm"
                                                        onClick={async () => {
                                                            await d(
                                                                callAction({
                                                                    id: c.id,
                                                                    method: 'PUT',
                                                                    body: {
                                                                        status:
                                                                            c.status ===
                                                                            'open'
                                                                                ? 'closed'
                                                                                : 'open'
                                                                    }
                                                                })
                                                            );

                                                            load();
                                                        }}
                                                    >
                                                        {c.status === 'open'
                                                            ? 'Close call'
                                                            : 'Reopen'}
                                                    </button>

                                                    <button
                                                        className="btn warn sm"
                                                        onClick={() => arch(c)}
                                                    >
                                                        Archive
                                                    </button>
                                                </>
                                            ))}
                                    </div>
                                </article>
                            ))}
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
