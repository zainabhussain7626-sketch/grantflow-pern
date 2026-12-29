
const BASE =
    (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';

export const qs = (o) => {
    const p = new URLSearchParams();

    Object.entries(o || {}).forEach(([k, v]) => {
        if (v !== '' && v !== undefined && v !== null) {
            p.set(k, v);
        }
    });

    const s = p.toString();
    return s ? '?' + s : '';
};

const headers = (json = false) => {
    const token = localStorage.getItem('gf');

    return {
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
    };
};

export async function api(path, { method = 'GET', body } = {}) {
    const form = body instanceof FormData;

    let response;

    try {
        response = await fetch(BASE + path, {
            method,
            headers: headers(!form && body !== undefined),
            body:
                body === undefined
                    ? undefined
                    : form
                        ? body
                        : JSON.stringify(body),
            cache: 'no-store'
        });
    } catch (error) {
        throw new Error(
            'Cannot connect to GrantFlow API. Please check your internet connection.'
        );
    }

    const contentType = response.headers.get('content-type') || '';

    let data = {};

    if (contentType.includes('application/json')) {
        data = await response.json().catch(() => ({}));
    } else {
        const text = await response.text().catch(() => '');
        data = { message: text };
    }

    if (!response.ok) {
        if (response.status === 401 && localStorage.getItem('gf')) {
            localStorage.removeItem('gf');
            window.dispatchEvent(new Event('gf-logout'));
        }

        const message =
            data.errors?.length
                ? data.errors.map(e => e.message).join('. ')
                : data.message ||
                  `Request failed (${response.status})`;

        throw new Error(message);
    }

    return data;
}

export async function download(path, name) {
    const response = await fetch(BASE + path, {
        headers: headers(),
        cache: 'no-store'
    });

    if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || `Download failed (${response.status})`);
    }

    const url = URL.createObjectURL(await response.blob());

    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();

    URL.revokeObjectURL(url);
}

export async function openHtml(path) {
    const response = await fetch(BASE + path, {
        headers: headers(),
        cache: 'no-store'
    });

    if (!response.ok) {
        throw new Error('Could not open the document');
    }

    const html = await response.text();
    const w = window.open('', '_blank');

    if (!w) {
        throw new Error('Please allow pop-ups to open this document.');
    }

    w.document.open();
    w.document.write(html);
    w.document.close();
}
