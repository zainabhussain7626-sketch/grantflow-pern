
// Factory for paginated list state (rows + meta + loading status).
// Used by calls, proposals, finance, ethics, users, audit.

import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { api, qs } from '../api/client';
import { notify } from './ui/uiSlice';

export function makeList(name, path) {
    const fetch = createAsyncThunk(
        name + '/fetch',
        async (params, { rejectWithValue }) => {
            try {
                const r = await api(path + qs(params));

                return {
                    rows: r.data,
                    meta: r.meta
                };
            } catch (e) {
                return rejectWithValue(e.message);
            }
        }
    );

    const slice = createSlice({
        name,

        initialState: {
            rows: [],
            meta: null,
            status: 'idle',
            error: ''
        },

        reducers: {},

        extraReducers: b =>
            b.addCase(fetch.pending, s => {
                s.status = 'loading';
            })
            .addCase(fetch.fulfilled, (s, a) => {
                s.rows = a.payload.rows;
                s.meta = a.payload.meta;
                s.status = 'ready';
            })
            .addCase(fetch.rejected, (s, a) => {
                s.status = 'error';
                s.error = a.payload || '';
            })
    });

    return {
        fetch,
        reducer: slice.reducer
    };
}

export const guarded = (type, fn) =>
    createAsyncThunk(
        type,
        async (arg, { dispatch, rejectWithValue }) => {
            try {
                return await fn(arg, dispatch);
            } catch (e) {
                dispatch(notify(e.message, true));

                return rejectWithValue(e.message);
            }
        }
    );
