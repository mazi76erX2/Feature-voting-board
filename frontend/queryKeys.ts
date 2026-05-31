import type { SortOrder } from "./api";

export const queryKeys = {
  ideas: (sort: SortOrder) => ["ideas", sort] as const,
} as const;
