
import { useNavigate } from 'react-router-dom';

import { Pill } from '../../components/ui';
import { money, day } from '../../utils/format';

export default function ProposalTable({ rows }) {
    const nav = useNavigate();

    return (
        <div className="tw">
            <table>
                <thead>
                    <tr>
                        <th>Title</th>
                        <th>Call</th>
                        <th>Owner</th>
                        <th>Budget</th>
                        <th>Status</th>
                        <th>Created</th>
                    </tr>
                </thead>

                <tbody>
                    {rows.map(p => (
                        <tr
                            key={p.id}
                            className="link"
                            tabIndex={0}
                            onClick={() => nav('/proposals/' + p.id)}
                            onKeyDown={e =>
                                e.key === 'Enter' && nav('/proposals/' + p.id)
                            }
                        >
                            <td>{p.title}</td>
                            <td>{p.call_title}</td>
                            <td>
                                {p.owner_name || 'Hidden (blind review)'}
                            </td>
                            <td>{money(p.total_budget)}</td>
                            <td>
                                <Pill s={p.status} />
                            </td>
                            <td>{day(p.created_at)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
