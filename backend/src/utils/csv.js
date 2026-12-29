
const cell = v => {
    const s = v === null || v === undefined
        ? ''
        : v instanceof Date
            ? v.toISOString()
            : String(v);

    return /[",\n]/.test(s)
        ? '"' + s.replace(/"/g, '""') + '"'
        : s;
};

exports.sendCsv = (res, name, rows, cols) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');

    res.setHeader(
        'Content-Disposition',
        `attachment; filename="${name}.csv"`
    );

    res.send([
        cols.map(c => c[1]).join(','),
        ...rows.map(r => cols.map(c => cell(r[c[0]])).join(','))
    ].join('\n'));
};
