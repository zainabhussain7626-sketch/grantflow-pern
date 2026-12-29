const express=require('express'),
cors=require('cors'),
helmet=require('helmet'),
path=require('path'),fs=require('fs');
const cfg=require('./config');
const {notFound,errorHandler}=require
('./middleware/error');
const app=express();
app.set('trust proxy',1);
app.use(helmet({crossOriginResourcePolicy:false}));
app.use(cors({origin:cfg.clientUrl.length?cfg.clientUrl:
    true,credentials:false}));
    app.use(express.json({limit:'1mb'}));
app.get('/api/health',
    (q,s)=>s.json({success:true,message:'GrantFlow API is running',
        data:{
            time:new Date().toISOString()
        }
    }
));
app.use('/api/auth',
    require('./routes/auth'));
    app.use('/api/calls',
        require('./routes/calls'));
        app.use('/api/proposals',
            require('./routes/proposals'));
app.use('/api',require('./routes/admin'));
app.use('/api',require('./routes/awards'));
app.use('/api',require('./routes/monitoring'));
app.use('/api',require('./routes/reports'));
app.use('/api',notFound);
// Serve the built React app when frontend/dist exists (single-server deployment)
const dist=path.join(__dirname,'..','..','frontend',
    'dist');
    if(fs.existsSync(dist)){
        app.use(express.static(dist));
        app.get('*',(q,s)=>s.sendFile(path.join(
            dist,'index.html')
        )
    )}
app.use(errorHandler);module.exports=app;
