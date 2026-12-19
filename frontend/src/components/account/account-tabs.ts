export const ACCOUNT_TABS = ["profile", "addresses", "orders", "favorites"] as const;
export type AccountTab = (typeof ACCOUNT_TABS)[number];

export function parseAccountTab(value: unknown): AccountTab {
  return ACCOUNT_TABS.find((tab) => tab === value) ?? "profile";
}
