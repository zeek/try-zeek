// Where the backend API lives. Empty means the page's own origin; set
// VITE_TRY_BRO_API_HOST at build time to use another host, e.g. during
// development (see the Makefile's dev target).
export const API_HOST = import.meta.env?.VITE_TRY_BRO_API_HOST || '';
