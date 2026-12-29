
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { makeList } from '../listSlice';
import { api } from '../../api/client';

export const fetchDashboard = createAsyncThunk(
    'analytics/dashboard',
    async (_, { rejectWithValue }) => {
        try {
            return (await api('/reports/dashboard')).data;
        } catch (e) {
            return rejectWithValue(e.message);
        }
    }
);

export const fetchAnalytics = createAsyncThunk(
    'analytics/fetch',
    async (_, { rejectWithValue }) => {
        try {
            return (await api('/reports/analytics')).data;
        } catch (e) {
            return rejectWithValue(e.message);
        }
    }
);

const a = makeList('audit', '/audit');

export const fetchAudit = a.fetch;
export const auditReducer = a.reducer;

export default createSlice({
    name: 'analytics',

    initialState: {
        dashboard: null,
        dashStatus: 'idle',
        data: null,
        status: 'idle'
    },

    reducers: {},

    extraReducers: b => b
        .addCase(fetchDashboard.pending, s => {
            s.dashStatus = 'loading';
        })
        .addCase(fetchDashboard.fulfilled, (s, a) => {
            s.dashboard = a.payload;
            s.dashStatus = 'ready';
        })
        .addCase(fetchDashboard.rejected, s => {
            s.dashStatus = 'error';
        })

        .addCase(fetchAnalytics.pending, s => {
            s.status = 'loading';
        })
        .addCase(fetchAnalytics.fulfilled, (s, a) => {
            s.data = a.payload;
            s.status = 'ready';
        })
        .addCase(fetchAnalytics.rejected, s => {
            s.status = 'error';
        })
}).reducer;
