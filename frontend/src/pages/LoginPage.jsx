
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import {
    login,
    register
} from '../features/auth/authSlice';

import { fetchMeta } from '../features/admin/adminSlice';

export default function LoginPage() {
    const d = useDispatch();

    const [up, setUp] = useState(false);
    const [busy, setBusy] = useState(false);

    const deps = useSelector(s => s.meta.departments);

    useEffect(() => {
        d(fetchMeta());
    }, [d]);

    const go = async e => {
        e.preventDefault();

        setBusy(true);

        await d(
            (up ? register : login)(
                Object.fromEntries(new FormData(e.target))
            )
        );

        setBusy(false);
    };

    return (
        <section className="hero">
            <div className="l">
                <h1>
                    Every grant, from first idea to final report.
                </h1>

                <p>
                    One place for funding calls, review, ethics approval,
                    budgets and compliance, so nothing is missing when
                    the auditors ask.
                </p>

                <div className="ledger">
                    <div>
                        <span>
                            Calls, proposals and reviews in one workflow
                        </span>
                        <b>6 roles</b>
                    </div>

                    <div>
                        <span>
                            Budget rules enforced on every expense
                        </span>
                        <b>100%</b>
                    </div>

                    <div>
                        <span>
                            Every approval and money change logged
                        </span>
                        <b>Audit</b>
                    </div>
                </div>
            </div>

            <div className="r">
                <div className="card auth">
                    <div className="tabs">
                        <button
                            className={!up ? 'on' : ''}
                            onClick={() => setUp(false)}
                        >
                            Sign in
                        </button>

                        <button
                            className={up ? 'on' : ''}
                            onClick={() => setUp(true)}
                        >
                            Create account
                        </button>
                    </div>

                    <form onSubmit={go} key={up}>
                        {up && (
                            <label>
                                Full name
                                <input
                                    name="name"
                                    required
                                    minLength={2}
                                />
                            </label>
                        )}

                        <label>
                            Email
                            <input
                                name="email"
                                type="email"
                                required
                                autoComplete="email"
                            />
                        </label>

                        <label>
                            Password
                            <input
                                name="password"
                                type="password"
                                required
                                minLength={up ? 8 : 1}
                            />
                        </label>

                        {up && (
                            <>
                                <label>
                                    Role
                                    <select name="role">
                                        <option value="researcher">
                                            Researcher
                                        </option>

                                        <option value="supervisor">
                                            Supervisor / department reviewer
                                        </option>

                                        <option value="reviewer">
                                            Peer reviewer
                                        </option>

                                        <option value="ethics">
                                            Ethics reviewer
                                        </option>

                                        <option value="finance">
                                            Finance officer
                                        </option>
                                    </select>
                                </label>

                                <label>
                                    Department
                                    <select name="department_id">
                                        <option value="">
                                            Select
                                        </option>

                                        {deps.map(x => (
                                            <option
                                                key={x.id}
                                                value={x.id}
                                            >
                                                {x.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label>
                                    Expertise keywords
                                    <input
                                        name="expertise"
                                        placeholder="climate, machine learning"
                                    />
                                </label>
                            </>
                        )}

                        <p>
                            <button
                                className="btn"
                                style={{ width: '100%' }}
                                disabled={busy}
                            >
                                {busy
                                    ? 'Please wait...'
                                    : up
                                        ? 'Create account'
                                        : 'Sign in'}
                            </button>
                        </p>
                    </form>

                    {!up && (
                        <p className="small">
                            Demo logins (password Passw0rd!): admin@,
                            researcher@, supervisor@, reviewer@,
                            ethics@, finance@grantflow.test
                        </p>
                    )}
                </div>
            </div>
        </section>
    );
}
