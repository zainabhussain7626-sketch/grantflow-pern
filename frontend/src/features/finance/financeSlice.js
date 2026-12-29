
import { makeList, guarded } from '../listSlice';

import { api } from '../../api/client';
import { notify } from '../ui/uiSlice';

const e = makeList('expenses', '/expenses');
const t = makeList('transfers', '/transfers');
const q = makeList('ethicsQueue', '/ethics');

export const fetchExpenses = e.fetch;
export const fetchTransfers = t.fetch;
export const fetchEthics = q.fetch;

export const expensesReducer = e.reducer;
export const transfersReducer = t.reducer;
export const ethicsReducer = q.reducer;

export const decide = guarded(
    'finance/decide',
    async ({ path, decision, note }, d) => {
        const r = await api(path, {
            method: 'PATCH',
            body: {
                decision,
                note
            }
        });

        d(notify(r.message));

        return r.data;
    }
);
