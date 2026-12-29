const jwt=require('jsonwebtoken');
const c=require('../config');
const {one}=require('../db');
const {E,h}=require('../utils/http');
exports.sign=u=>jwt.sign({id:u.id,role:u.role},
    c.jwtSecret,{expiresIn:c.jwtExpires});
exports.authenticate=h(async(req,res,next)=>{
    const t=(req.headers.authorization||'').replace(
        'Bearer ','')||req.query.token;if(!t)throw E.unauth();
        let p;
 try{
    p=jwt.verify(t,c.jwtSecret)}
    catch{
        throw E.unauth('Your session expired. Please sign in again.')}
 const u=await one('SELECT id,name,email,role,department_id,expertise,is_active FROM users WHERE id=$1',
    [p.id]);if(!u||!u.is_active)throw E.unauth('This account is not active.');req.user=u;next()});
// authorize('finance') lets finance AND admin through
exports.authorize=(...roles)=>(
       req,res,next)=>roles.includes(req.user.role)||req.user.role===
    'admin'?next():next(E.forbid('Your role cannot do this.'));
