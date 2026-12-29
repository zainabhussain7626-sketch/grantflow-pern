
const { q } = require('../db');
const { sendMail } = require('./mailer');

const audit = (db, req, action, entityType, entityId, details = {}) => q(
    'INSERT INTO audit_logs(user_id,user_label,action,entity_type,entity_id,details,ip) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [
        req.user?.id || null,
        req.user ? `${req.user.name} (${req.user.role})` : 'system',
        action,
        entityType,
        entityId,
        JSON.stringify(details),
        req.ip
    ],
    db
);

const history = (db, type, id, from, to, userId, note) => q(
    'INSERT INTO status_history(entity_type,entity_id,from_status,to_status,changed_by,note) VALUES($1,$2,$3,$4,$5,$6)',
    [
        type,
        id,
        from,
        to,
        userId,
        note || null
    ],
    db
);

// In-app notification for each user id; an email is also sent when SMTP is configured.
async function notify(db, userIds, title, body = '', link = null) {
    const ids = [...new Set([].concat(userIds).filter(Boolean))];

    for (const id of ids) {
        await q(
            'INSERT INTO notifications(user_id,title,body,link) VALUES($1,$2,$3,$4)',
            [id, title, body, link],
            db
        );
    }

    if (ids.length) {
        q('SELECT email FROM users WHERE id=ANY($1)', [ids])
            .then(r => r.rows.forEach(u => sendMail(u.email, title, body)))
            .catch(() => {});
    }
}

module.exports = {
    audit,
    history,
    notify
};
