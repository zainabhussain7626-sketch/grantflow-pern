const cfg=require('./src/config');const app=require('./src/app');const {pool}=require('./src/db');
pool.query('SELECT 1').then(()=>app.listen(cfg.port,()=>console.log('GrantFlow API running on http://localhost:'+cfg.port))).catch(e=>{console.error('Cannot connect to PostgreSQL. Check DATABASE_URL in .env.\n'+e.message);process.exit(1)});
