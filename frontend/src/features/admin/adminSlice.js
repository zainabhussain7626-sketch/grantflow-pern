
import { createSlice } from '@reduxjs/toolkit';

import { makeList, guarded } from '../listSlice';
import { api } from '../../api/client';
import { notify } from '../ui/uiSlice';

const u = makeList('users', '/users');

export const fetchUsers = u.fetch;
export const usersReducer = u.reducer;

export const fetchMeta = guarded(
    'admin/meta',
    async () => (await api('/meta')).data
);

export const adminAction = guarded(
    'admin/action',
    async ({ path, method = 'POST', body }, d) => {
        const r = await api(path, { method, body });

        d(notify(r.message));

        await d(fetchMeta());

        return r.data;
    }
);

export default createSlice({
    name: 'meta',

    initialState: {
        departments: [],
        templates: []
    },

    reducers: {},

    extraReducers: b =>
        b.addCase(fetchMeta.fulfilled, (s, a) => {
            s.departments = a.payload.departments;
            s.templates = a.payload.templates;
        })
}).reducer;
