
const c = require('../config');

let t = null;

if (c.smtp.host) {
    t = require('nodemailer').createTransport({
        host: c.smtp.host,
        port: c.smtp.port,
        auth: c.smtp.user
            ? {
                user: c.smtp.user,
                pass: c.smtp.pass
            }
            : undefined
    });
}

exports.sendMail = async (to, subject, text) => {
    if (!t) return;

    try {
        await t.sendMail({
            from: c.mailFrom,
            to,
            subject: '[GrantFlow] ' + subject,
            text
        });
    } catch (e) {
        console.error('Mail failed:', e.message);
    }
};
