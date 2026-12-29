
const path = require('path');
const dotenv = require('dotenv');

// Load ONLY backend/.env
dotenv.config({
    path: path.resolve(__dirname, '../.env')
});

module.exports = {
    port: Number(process.env.PORT) || 3000,

    databaseUrl: process.env.DATABASE_URL,

    dbSsl: process.env.DB_SSL === 'true' || !!process.env.NEON_BRANCH,

    jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',

    jwtExpires: process.env.JWT_EXPIRES || '7d',

    clientUrl: (process.env.CLIENT_URL || '')
        .split(',')
        .filter(Boolean),

    uploadDir: path.resolve(process.env.UPLOAD_DIR || 'uploads'),

    smtp: {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    },

    mailFrom: process.env.MAIL_FROM ||
        'GrantFlow <no-reply@grantflow.local>'
};
