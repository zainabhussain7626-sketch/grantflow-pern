
import { createSlice } from '@reduxjs/toolkit';

import { makeList, guarded } from '../listSlice';
import { api } from '../../api/client';
import { notify } from '../ui/uiSlice';

const l = makeList('proposalList', '/proposals');

export const fetchProposals = l.fetch;
export const proposalListReducer = l.reducer;

export const fetchProposal = guarded(
    'proposals/detail',
    async id => (await api('/proposals/' + id)).data
);

export const createProposal = guarded(
    'proposals/create',
    async (body, d) => {
        const r = await api('/proposals', {
            method: 'POST',
            body
        });

        d(notify(r.message));

        return r.data;
    }
);

// Any change on a proposal (submit, approve, add item, upload, ...): call API, show server message, reload the detail.
export const runAction = guarded(
    'proposals/action',
    async ({ id, path, method = 'POST', body, msg }, d) => {
        const r = await api(path, {
            method,
            body
        });

        d(notify(msg || r.message || 'Saved'));

        await d(fetchProposal(id));

        return r.data;
    }
);

const s = createSlice({
    name: 'proposals',

    initialState: {
        detail: null,
        status: 'idle'
    },

    reducers: {
        clearDetail: st => {
            st.detail = null;
            st.status = 'idle';
        }
    },

    extraReducers: b => b
        .addCase(fetchProposal.pending, st => {
            if (!st.detail) {
                st.status = 'loading';
            }
        })
        .addCase(fetchProposal.fulfilled, (st, a) => {
            st.detail = a.payload;
            st.status = 'ready';
        })
        .addCase(fetchProposal.rejected, st => {
            st.status = 'error';
        })
});

export const { clearDetail } = s.actions;

export default s.reducer;
