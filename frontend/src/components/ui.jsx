
import { useEffect, useState } from 'react';
import { label, money } from '../utils/format';

export const Pill = ({ s }) => (
    <span className={'pill ' + String(s).split(' ')[0]}>
        {label(s)}
    </span>
);

export const Stat = ({ n, l }) => (
    <div className="card stat">
        <b>{n}</b>
        <span>{l}</span>
    </div>
);

export const Skeleton = () => (
    <div>
        {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="skel" />
        ))}
    </div>
);

export const Empty = ({ title, text }) => (
    <div className="empty">
        <h3>{title}</h3>
        <p>{text}</p>
    </div>
);

export const Err = ({ text }) => (
    <Empty
        title="That did not load"
        text={text || 'Check that the backend is running, then refresh.'}
    />
);

export const Band = ({ img, title, sub }) => (
    <header
        className="band"
        style={{
            backgroundImage: `url(/assets/${img}.svg)`
        }}
    >
        <div>
            <h1>{title}</h1>
            <p>{sub}</p>
        </div>
    </header>
);

export function Bars({ rows, fmt = money }) {
    if (!rows || !rows.length) {
        return (
            <Empty
                title="Nothing to show yet"
                text="Data appears as the workflow progresses."
            />
        );
    }

    const m = Math.max(...rows.map(r => r.v), 1);

    return (
        <div className="chart">
            {rows.map(r => (
                <div className="pt" key={r.k}>
                    <div className="row">
                        <span>{label(r.k)}</span>
                        <b>{fmt(r.v)}</b>
                    </div>

                    <div className="bar">
                        <i
                            style={{
                                width: Math.min(100, 100 * r.v / m) + '%'
                            }}
                        />
                    </div>
                </div>
            ))}
        </div>
    );
}

// Search / filter / sort controls. Search text is debounced so the API is not called on every key press.
export function ListBar({ params, set, filters = [], sorts = [] }) {
    const [q, setQ] = useState(params.q || '');

    useEffect(() => {
        const t = setTimeout(
            () => q !== (params.q || '') && set({ ...params, q, page: 1 }),
            350
        );

        return () => clearTimeout(t);
    }, [q]); // eslint-disable-line

    return (
        <div className="bar-top">
            <label>
                Search
                <input
                    value={q}
                    onChange={e => setQ(e.target.value)}
                    placeholder="Type to search"
                />
            </label>

            {filters.map(f => (
                <label key={f.key}>
                    {f.label}

                    <select
                        value={params[f.key] || ''}
                        onChange={e =>
                            set({
                                ...params,
                                [f.key]: e.target.value,
                                page: 1
                            })
                        }
                    >
                        <option value="">All</option>

                        {f.options.map(o => (
                            <option
                                key={o.value ?? o}
                                value={o.value ?? o}
                            >
                                {label(o.label ?? o)}
                            </option>
                        ))}
                    </select>
                </label>
            ))}

            {sorts.length > 0 && (
                <label>
                    Sort by

                    <select
                        value={params.sort}
                        onChange={e =>
                            set({
                                ...params,
                                sort: e.target.value,
                                page: 1
                            })
                        }
                    >
                        {sorts.map(s => (
                            <option key={s[0]} value={s[0]}>
                                {s[1]}
                            </option>
                        ))}
                    </select>
                </label>
            )}
        </div>
    );
}

export function Pager({ meta, params, set }) {
    if (!meta) return null;

    return (
        <div className="pager">
            <span>
                {meta.total} result{meta.total === 1 ? '' : 's'} ·
                page {meta.page} of {meta.pages}
            </span>

            <span className="row">
                <button
                    className="btn alt sm"
                    disabled={meta.page <= 1}
                    onClick={() =>
                        set({
                            ...params,
                            page: meta.page - 1
                        })
                    }
                >
                    Previous
                </button>

                <button
                    className="btn alt sm"
                    disabled={meta.page >= meta.pages}
                    onClick={() =>
                        set({
                            ...params,
                            page: meta.page + 1
                        })
                    }
                >
                    Next
                </button>
            </span>
        </div>
    );
}

// Handles loading, error and empty states for a list in one place.
export const Async = ({ status, error, empty, children, count }) =>
    status === 'loading' || status === 'idle'
        ? <Skeleton />
        : status === 'error'
            ? <Err text={error} />
            : count === 0
                ? empty
                : children;
