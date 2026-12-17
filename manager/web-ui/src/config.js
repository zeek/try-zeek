// Where the backend API lives. Empty means the page's own origin; set
// REACT_APP_TRY_BRO_API_HOST at build time to use another host, e.g. during
// development (see the Makefile's dev target).
export const API_HOST = process.env.REACT_APP_TRY_BRO_API_HOST || '';
