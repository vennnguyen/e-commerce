/**
 * The information pages. Texts are in `support.<key>` of the message file, as
 * `s1…sN` so that an admin can replace each one (`/admin/locales/[code]`).
 */
export const INFO_PAGES = {
  warranty: { path: "/support/warranty", sections: ["s1", "s2", "s3"] },
  returns: { path: "/support/returns", sections: ["s1", "s2", "s3", "s4"] },
  payment: { path: "/support/payment", sections: ["s1", "s2", "s3", "s4"] },
  shipping: { path: "/support/shipping", sections: ["s1", "s2", "s3", "s4"] },
  terms: { path: "/terms", sections: ["s1", "s2", "s3", "s4", "s5"] },
  privacy: { path: "/privacy", sections: ["s1", "s2", "s3", "s4", "s5"] },
} as const;

export type InfoPageKey = keyof typeof INFO_PAGES;

/** The ones under `/support/[slug]`, in the order they are listed. */
export const SUPPORT_SLUGS = ["shipping", "payment", "returns", "warranty"] as const;

export const FAQ_KEYS = ["q1", "q2", "q3", "q4", "q5", "q6"] as const;
