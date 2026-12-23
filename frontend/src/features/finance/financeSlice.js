import {makeList,guarded} from '../listSlice';import {api} from '../../api/client';import {notify} from '../ui/uiSlice';
const e=makeList('expenses','/expenses'),t=makeList('transfers','/transfers'),q=makeList('ethicsQueue','/ethics');
export const fetchExpenses=e.fetch,fetchTransfers=t.fetch,fetchEthics=q.fetch;export const expensesReducer=e.reducer,transfersReducer=t.reducer,ethicsReducer=q.reducer;
export const decide=guarded('finance/decide',async({path,decision,note},d)=>{const r=await api(path,{method:'PATCH',body:{decision,note}});d(notify(r.message));return r.data});
