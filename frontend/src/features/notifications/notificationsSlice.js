
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { api, qs } from '../../api/client';

export const fetchNotifications = createAsyncThunk(
    'notifications/fetch',
    async (p, { rejectWithValue }) => {
        try {
            const r = await api('/notifications' + qs(p));

            return {
                rows: r.data,
                meta: r.meta
            };
        } catch (e) {
            return rejectWithValue(e.message);
        }
    }
);

export const fetchUnread = createAsyncThunk(
    'notifications/unread',
    async () => (await api('/notifications?limit=1')).meta.unread
);

export const markRead = createAsyncThunk(
    'notifications/read',
    async (id, { dispatch }) => {
        await api('/notifications/' + id + '/read', {
            method: 'PATCH'
        });

        dispatch(fetchUnread());

        return id;
    }
);

export const markAll = createAsyncThunk(
    'notifications/readAll',
    async (_, { dispatch }) => {
        await api('/notifications/read-all', {
            method: 'POST'
        });

        dispatch(fetchUnread());
    }
);

export default createSlice({
    name: 'notifications',

    initialState: {
        rows: [],
        meta: null,
        unread: 0,
        status: 'idle'
    },

    reducers: {},

    extraReducers: b => b
        .addCase(fetchNotifications.pending, s => {
            s.status = 'loading';
        })
        .addCase(fetchNotifications.fulfilled, (s, a) => {
            s.rows = a.payload.rows;
            s.meta = a.payload.meta;
            s.unread = a.payload.meta.unread;
            s.status = 'ready';
        })
        .addCase(fetchNotifications.rejected, s => {
            s.status = 'error';
        })

        .addCase(fetchUnread.fulfilled, (s, a) => {
            s.unread = a.payload;
        })

        .addCase(markRead.fulfilled, (s, a) => {
            const n = s.rows.find(x => x.id === a.payload);

            if (n) {
                n.is_read = true;
            }
        })

        .addCase(markAll.fulfilled, s => {
            s.rows.forEach(n => {
                n.is_read = true;
            });
        })
}).reducer;
