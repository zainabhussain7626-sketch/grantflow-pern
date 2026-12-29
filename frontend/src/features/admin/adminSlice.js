
import { createSlice } from '@reduxjs/toolkit';

import { makeList, guarded } from '../listSlice';
import { api } from '../../api/client';
import { notify } from '../ui/uiSlice';

const u = makeList('users', '/users');

export const fetchUsers = u.fetch;
export const usersReducer = u.reducer;

export const fetchMeta = guarded(
    'admin/meta',
    async () => {
        const response = await api('/meta');

        if (!response.success) {
            throw new Error(response.message || 'Could not load application data.');
        }

        const data = response.data || {};

        return {
            departments: Array.isArray(data.departments)
                ? data.departments
                : [],
            templates: Array.isArray(data.templates)
                ? data.templates
                : []
        };
    }
);

export const adminAction = guarded(
    'admin/action',
    async ({ path, method = 'POST', body }, dispatch) => {
        const response = await api(path, { method, body });

        dispatch(notify(response.message || 'Action completed successfully.'));

        await dispatch(fetchMeta());

        return response.data;
    }
);

const initialState = {
    departments: [],
    templates: [],
    loading: false,
    error: null
};

const metaSlice = createSlice({
    name: 'meta',

    initialState,

    reducers: {},

    extraReducers: builder => {
        builder
            .addCase(fetchMeta.pending, state => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchMeta.fulfilled, (state, action) => {
                state.loading = false;

                const data = action.payload || {};

                state.departments = Array.isArray(data.departments)
                    ? data.departments
                    : [];

                state.templates = Array.isArray(data.templates)
                    ? data.templates
                    : [];
            })
            .addCase(fetchMeta.rejected, (state, action) => {
                state.loading = false;
                state.error =
                    action.error?.message || 'Could not load application data.';
            });
    }
});

export default metaSlice.reducer;
