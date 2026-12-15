/** Shared by the server page (reads ?tab=) and the client tabs. */
export const ACCOUNT_TABS = ["profile", "addresses", "orders"] as const;
export type AccountTab = (typeof ACCOUNT_TABS)[number];
