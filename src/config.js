const config = globalThis.AIX_CONFIG ?? {};

export const GOOGLE_CLIENT_ID = config.GOOGLE_CLIENT_ID ?? "";
export const APPS_SCRIPT_URL = config.APPS_SCRIPT_URL ?? "";

export const isConfigured = () => /^https?:\/\//.test(APPS_SCRIPT_URL) && !APPS_SCRIPT_URL.includes("REPLACE_WITH");
