const {ApiError}=require('../utils/http');
exports.notFound=(req,res)=>res.status(404).json({
    success:false,message:'Route not found: '+req.method+' '+req.originalUrl});
exports.errorHandler=(e,req,res,next)=>{
    let s=500,m='Something went wrong on the server.',errors;
 if
 (e instanceof ApiError){
    s=e.status;m=e.message;errors=e.errors
}
 else if
 (e.code==='23505'){
    s=409;m='That record already exists.'
}
else if
(e.code==='23503'){
    s=400;m='A related record does not exist, or it is still in use.'}

 else if
 (e.code==='23514'||e.code==='22P02'||e.code==='22007'){
    s=400;m='One of the values is not allowed.'
}
    else if
    (e.code==='P0001'){
        s=403;m=e.message}
 else if
 (e.name==='MulterError')
{
    s=400;m=e.code==='LIMIT_FILE_SIZE'?'File is too large (10 MB maximum).'
    :e.message
}
 else if
 (e.type==='entity.parse.failed'){
    s=400;m='Request body is not valid JSON.'
}
else 
    console.error(e);
 res.status(s).json({
    success:false,message:m,...(errors?{errors}:{})
}
)};
