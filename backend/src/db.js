const {Pool,types}=require('pg');const c=require('./config');
types.setTypeParser(1700,parseFloat);types.setTypeParser(20,parseInt);types.setTypeParser(1082,v=>v); // NUMERIC and BIGINT as numbers, DATE as plain string
const pool=new Pool({connectionString:c.databaseUrl,ssl:c.dbSsl?{rejectUnauthorized:false}:undefined});
const q=(text,params=[],client=pool)=>client.query(text,params);
const one=async(text,params,client)=>(await q(text,params,client)).rows[0];
// Runs fn inside a PostgreSQL transaction (all-or-nothing).
async function tx(fn){const cl=await pool.connect();try{await cl.query('BEGIN');const r=await fn(cl);await cl.query('COMMIT');return r}catch(e){await cl.query('ROLLBACK');throw e}finally{cl.release()}}
module.exports={pool,q,one,tx};
