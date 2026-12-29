
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api'; // set VITE_API_URL when the API is hosted on another domain

// Single place that talks to the backend: adds the JWT, unwraps errors into readable messages.
export const qs = o => {
    const p = new URLSearchParams();

    Object.entries(o || {}).forEach(([k, v]) => {
        if (v !== '' && v !== undefined && v !== null) {
            p.set(k, v);
        }
    });

    const s = p.toString();

    return s ? '?' + s : '';
};

const headers = json => {
    const t = localStorage.getItem('gf');

    return {
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        ...(t ? { Authorization: 'Bearer ' + t } : {})
    };
};

export async function api(path, { method = 'GET', body } = {}) {
    const form = body instanceof FormData;

    const r = await fetch(BASE + path, {
        method,
        headers: headers(!form && body !== undefined),
        body: body === undefined
            ? undefined
            : form
                ? body
                : JSON.stringify(body)
    });

    const d = await r.json().catch(() => ({}));

    if (!r.ok) {
        if (r.status === 401 && localStorage.getItem('gf')) {
            localStorage.removeItem('gf');
            window.dispatchEvent(new Event('gf-logout'));
        }

        throw new Error(
            d.errors?.length
                ? d.errors.map(e => e.message).join('. ')
                : d.message || 'Request failed'
        );
    }

    return d;
}

// Downloads a protected file (CSV report, uploaded document) with the login token.
export async function download(path, name) {
    const r = await fetch(BASE + path, {
        headers: headers()
    });

    if (!r.ok) {
        const d = await r.json().catch(() => ({}));
        throw new Error(d.message || 'Download failed');
    }

    const u = URL.createObjectURL(await r.blob());

    const a = document.createElement('a');
    a.href = u;
    a.download = name;
    a.click();

    URL.revokeObjectURL(u);
}

export async function openHtml(path) {
    const r = await fetch(BASE + path, {
        headers: headers()
    });

    if (!r.ok) {
        throw new Error('Could not open the document');
    }

    const w = window.open('', '_blank');

    w.document.write(await r.text());
    w.document.close();
}
