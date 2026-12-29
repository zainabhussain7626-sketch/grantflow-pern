
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';

import {
    fetchProposal,
    runAction,
    clearDetail
} from '../features/proposals/proposalsSlice';

import {
    Band,
    Skeleton,
    Err
} from '../components/ui';

import { useConfirm } from '../components/ConfirmProvider';

import OverviewTab from '../features/proposals/tabs/OverviewTab';
import BudgetTab from '../features/proposals/tabs/BudgetTab';
import DocumentsTab from '../features/proposals/tabs/DocumentsTab';
import ReviewTab from '../features/proposals/tabs/ReviewTab';
import EthicsTab from '../features/proposals/tabs/EthicsTab';
import FinanceTab from '../features/proposals/tabs/FinanceTab';
import DeliveryTab from '../features/proposals/tabs/DeliveryTab';
import ComplianceTab from '../features/proposals/tabs/ComplianceTab';
import HistoryTab from '../features/proposals/tabs/HistoryTab';

const VIEW = {
    overview: OverviewTab,
    budget: BudgetTab,
    documents: DocumentsTab,
    review: ReviewTab,
    ethics: EthicsTab,
    finance: FinanceTab,
    delivery: DeliveryTab,
    compliance: ComplianceTab,
    history: HistoryTab
};

export default function ProposalDetailPage() {
    const { id } = useParams();

    const d = useDispatch();
    const ask = useConfirm();

    const user = useSelector(s => s.auth.user);

    const {
        detail: v,
        status: st
    } = useSelector(s => s.proposals);

    const [tab, setTab] = useState('overview');

    useEffect(() => {
        d(clearDetail());
        setTab('overview');
        d(fetchProposal(id));

        return () => {
            d(clearDetail());
        };
    }, [id, d]);

    if (st === 'error') {
        return (
            <>
                <Band
                    img="proposals"
                    title="Proposal"
                    sub=""
                />

                <div className="pad">
                    <Err text="This proposal does not exist or you do not have access to it." />
                </div>
            </>
        );
    }

    if (!v) {
        return (
            <>
                <Band
                    img="proposals"
                    title="Proposal"
                    sub="Loading"
                />

                <div className="pad">
                    <Skeleton />
                </div>
            </>
        );
    }

    const P = '/proposals/' + id;
    const aw = ['awarded', 'closed'].includes(v.proposal.status);
    const rev = user.role === 'reviewer';

    // act(path, {method, body}, message): one call used by every tab; reloads the proposal afterwards
    const act = (path, { method = 'POST', body } = {}, msg) =>
        d(runAction({
            id,
            path,
            method,
            body,
            msg
        }));

    const tabs = [
        ['overview', 'Overview'],
        ['budget', 'Budget'],
        ['documents', 'Documents'],
        ['review', 'Review'],
        ...(aw
            ? [
                ['ethics', 'Ethics'],
                ['finance', 'Finance'],
                ['delivery', 'Delivery']
            ]
            : []),
        ...(v.compliance
            ? [
                ['compliance', 'Compliance']
            ]
            : []),
        ['history', 'History']
    ];

    const Tab = VIEW[
        tabs.some(t => t[0] === tab)
            ? tab
            : 'overview'
    ];

    return (
        <>
            <Band
                img="proposals"
                title={v.proposal.title}
                sub={
                    v.call.title +
                    (rev && v.call.review_mode === 'blind'
                        ? ' · blind review'
                        : '')
                }
            />

            <div className="pad page">
                <div className="tabs" role="tablist">
                    {tabs.map(t => (
                        <button
                            key={t[0]}
                            role="tab"
                            aria-selected={tab === t[0]}
                            className={tab === t[0] ? 'on' : ''}
                            onClick={() => setTab(t[0])}
                        >
                            {t[1]}
                        </button>
                    ))}
                </div>

                <Tab
                    v={v}
                    user={user}
                    P={P}
                    id={id}
                    act={act}
                    ask={ask}
                />
            </div>
        </>
    );
}
