
const { q } = require('../db');

// Builds a safe paginated/sortable/filterable list query.
// Column names come from a whitelist, values are parameterized.
async function paged(req, {
    select,
    from,
    where = [],
    params = [],
    sorts,
    defaultSort
}) {
    const page = Math.max(1, +req.query.page || 1);
    const limit = Math.min(100, Math.max(1, +req.query.limit || 10));
    const offset = (page - 1) * limit;

    const [f, d] = String(req.query.sort || defaultSort).split(':');

    const col = sorts[f] || sorts[defaultSort.split(':')[0]];

    const dir = (d || defaultSort.split(':')[1]) === 'asc'
        ? 'ASC'
        : 'DESC';

    const w = where.length
        ? 'WHERE ' + where.join(' AND ')
        : '';

    const total = (
        await q(
            `SELECT count(*)::int c FROM ${from} ${w}`,
            params
        )
    ).rows[0].c;

    const rows = (
        await q(
            `SELECT ${select} FROM ${from} ${w} ORDER BY ${col} ${dir}, 1 DESC LIMIT ${limit} OFFSET ${offset}`,
            params
        )
    ).rows;

    return {
        rows,
        meta: {
            page,
            limit,
            total,
            pages: Math.max(1, Math.ceil(total / limit)),
            sort: f + ':' + dir.toLowerCase()
        }
    };
}

module.exports = {
    paged
};
