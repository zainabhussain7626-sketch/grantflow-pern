
import { configureStore } from '@reduxjs/toolkit';

import auth from '../features/auth/authSlice';
import ui from '../features/ui/uiSlice';
import calls from '../features/calls/callsSlice';

import proposals, {
    proposalListReducer
} from '../features/proposals/proposalsSlice';

import analytics, {
    auditReducer
} from '../features/analytics/analyticsSlice';

import notifications from '../features/notifications/notificationsSlice';

import meta, {
    usersReducer
} from '../features/admin/adminSlice';

import {
    expensesReducer,
    transfersReducer,
    ethicsReducer
} from '../features/finance/financeSlice';

export const store = configureStore({
    reducer: {
        auth,
        ui,
        calls,
        proposals,
        proposalList: proposalListReducer,
        analytics,
        audit: auditReducer,
        notifications,
        meta,
        users: usersReducer,
        expenses: expensesReducer,
        transfers: transfersReducer,
        ethicsQueue: ethicsReducer
    }
});
