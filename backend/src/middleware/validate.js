
const { E } = require('../utils/http');

exports.validate = (schema, where = 'body') => (req, res, next) => {
    const r = schema.safeParse(req[where]);

    if (!r.success) {
        return next(
            E.bad(
                'Please fix the highlighted fields.',
                r.error.issues.map(i => ({
                    field: i.path.join('.'),
                    message: i.message
                }))
            )
        );
    }

    req[where] = r.data;

    next();
};
