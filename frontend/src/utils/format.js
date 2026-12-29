
export const money = n =>
    '$' + Math.round(+n || 0).toLocaleString();

export const label = s =>
    String(s ?? '').replace(/_/g, ' ');

export const day = d =>
    d ? String(d).slice(0, 10) : '';

export const stamp = d =>
    d
        ? new Date(d).toLocaleString([], {
            dateStyle: 'medium',
            timeStyle: 'short'
        })
        : '';

export const HEADS = [
    'personnel',
    'equipment',
    'travel',
    'consumables'
];
