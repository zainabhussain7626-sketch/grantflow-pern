
class ApiError extends Error {
    constructor(status, message, errors) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

const E = {
    bad: (m, e) => new ApiError(400, m, e),
    unauth: m => new ApiError(401, m || 'Please sign in.'),
    forbid: m => new ApiError(403, m || 'You are not allowed to do this.'),
    notFound: m => new ApiError(404, m || 'Not found.'),
    conflict: m => new ApiError(409, m),
    unproc: m => new ApiError(422, m)
};

// One response shape for every endpoint: {success, message, data, meta}
const ok = (res, data = null, { message, meta, status = 200 } = {}) =>
    res.status(status).json({
        success: true,
        message: message || 'OK',
        data,
        ...(meta ? { meta } : {})
    });

const h = fn => (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

module.exports = {
    ApiError,
    E,
    ok,
    h
};
