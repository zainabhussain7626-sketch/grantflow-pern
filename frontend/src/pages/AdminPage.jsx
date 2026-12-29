
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
    fetchUsers,
    fetchMeta,
    adminAction
} from '../features/admin/adminSlice';

import {
    Band,
    Async,
    Empty,
    Pager,
    ListBar,
    Pill
} from '../components/ui';

const ROLES = [
    'researcher',
    'supervisor',
    'reviewer',
    'ethics',
    'finance',
    'admin'
];

export default function AdminPage() {
    const d = useDispatch();

    const { rows, meta, status } = useSelector(s => s.users);
    const { departments, templates } = useSelector(s => s.meta);

    const [params, set] = useState({
        q: '',
        role: '',
        sort: 'name:asc',
        page: 1
    });

    useEffect(() => {
        d(fetchUsers(params));
    }, [params, d]);

    useEffect(() => {
        d(fetchMeta());
    }, [d]);

    const reload = () => d(fetchUsers(params));

    const patch = async (id, body) => {
        await d(
            adminAction({
                path: '/users/' + id,
                method: 'PATCH',
                body
            })
        );

        reload();
    };

    const addDept = async e => {
        e.preventDefault();

        const f = e.target;

        await d(
            adminAction({
                path: '/departments',
                body: Object.fromEntries(new FormData(f))
            })
        );

        f.reset();
    };

    const setApprover = (x, v) =>
        d(
            adminAction({
                path: '/departments/' + x.id,
                method: 'PUT',
                body: {
                    name: x.name,
                    approver_id: v || null
                }
            })
        );

    const addTpl = async e => {
        e.preventDefault();

        const f = e.target;
        const fd = new FormData(f);

        await d(
            adminAction({
                path: '/templates',
                body: {
                    name: fd.get('name'),
                    required_fields: fd.getAll('f')
                }
            })
        );

        f.reset();
    };

    const sups = rows.filter(u => u.role === 'supervisor');

    return (
        <>
            <Band
                img="calls"
                title="Administration"
                sub="Users, departments, approval hierarchy and proposal templates"
            />

            <div className="pad page">
                <div className="card">
                    <h2>Users</h2>

                    <ListBar
                        params={params}
                        set={set}
                        filters={[
                            {
                                key: 'role',
                                label: 'Role',
                                options: ROLES
                            }
                        ]}
                        sorts={[
                            ['name:asc', 'Name'],
                            ['role:asc', 'Role'],
                            ['created:desc', 'Newest']
                        ]}
                    />

                    <Async
                        status={status}
                        count={rows.length}
                        empty={
                            <Empty
                                title="No users"
                                text="Nothing matches your filters."
                            />
                        }
                    >
                        <div className="tw">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Email</th>
                                        <th>Department</th>
                                        <th>Role</th>
                                        <th>Active</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {rows.map(u => (
                                        <tr key={u.id}>
                                            <td>{u.name}</td>
                                            <td>{u.email}</td>
                                            <td>{u.department}</td>

                                            <td>
                                                <select
                                                    value={u.role}
                                                    onChange={e =>
                                                        patch(u.id, {
                                                            role: e.target.value
                                                        })
                                                    }
                                                >
                                                    {ROLES.map(r => (
                                                        <option key={r}>
                                                            {r}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>

                                            <td>
                                                <button
                                                    className="btn alt sm"
                                                    onClick={() =>
                                                        patch(u.id, {
                                                            is_active: !u.is_active
                                                        })
                                                    }
                                                >
                                                    {u.is_active
                                                        ? 'Deactivate'
                                                        : 'Activate'}
                                                </button>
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

                <div className="two">
                    <div className="card">
                        <h2>Departments and approval hierarchy</h2>

                        <p className="small">
                            The department approver is the supervisor who
                            approves proposals before they go to review.
                        </p>

                        {departments.map(x => (
                            <div className="row" key={x.id}>
                                <b>{x.name}</b>

                                <select
                                    defaultValue={x.approver_id || ''}
                                    onChange={e =>
                                        setApprover(x, e.target.value)
                                    }
                                >
                                    <option value="">
                                        No approver (admin approves)
                                    </option>

                                    {sups.map(s => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        ))}

                        <form onSubmit={addDept} className="row">
                            <input
                                name="name"
                                placeholder="New department"
                                required
                            />

                            <button className="btn sm">
                                Add
                            </button>
                        </form>
                    </div>

                    <div className="card">
                        <h2>Proposal templates</h2>

                        {templates.map(t => (
                            <div key={t.id} className="pt">
                                <b>{t.name}</b>

                                <div className="tags">
                                    {t.required_fields.map(f => (
                                        <Pill key={f} s={f} />
                                    ))}
                                </div>
                            </div>
                        ))}

                        <form onSubmit={addTpl}>
                            <label>
                                New template name
                                <input name="name" required />
                            </label>

                            {[
                                'abstract',
                                'objectives',
                                'methodology',
                                'timeline',
                                'outcomes'
                            ].map(f => (
                                <label key={f}>
                                    <input
                                        type="checkbox"
                                        name="f"
                                        value={f}
                                        defaultChecked
                                        style={{ width: 'auto' }}
                                    />

                                    Require {f}
                                </label>
                            ))}

                            <button className="btn sm">
                                Create template
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </>
    );
}
