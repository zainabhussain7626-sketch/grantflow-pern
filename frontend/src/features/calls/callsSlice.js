
import { makeList, guarded } from '../listSlice';

import { api } from '../../api/client';
import { notify } from '../ui/uiSlice';

const l = makeList('calls', '/calls');

export const fetchCalls = l.fetch;

export default l.reducer;

export const createCall = guarded(
    'calls/create',
    async (body, d) => {
        const r = await api('/calls', {
            method: 'POST',
            body
        });

        d(notify(r.message));

        return r.data;
    }
);

export const callAction = guarded(
    'calls/action',
    async ({ id, method, path = '', body }, d) => {
        const r = await api('/calls/' + id + path, {
            method,
            body
        });

        d(notify(r.message));

        return r.data;
    }
);
