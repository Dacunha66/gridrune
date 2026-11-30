// Colours per rarity for sparks and glows (result, shop, events). Its own file, so these screens do not load each other.
export const RARITY_COLORS: Record<string, string[]> = {
  common: ['#ffffff', '#c7ccd6'],
  uncommon: ['#4ade80', '#bbf7d0', '#ffffff'],
  rare: ['#60a5fa', '#bfdbfe', '#ffffff'],
  epic: ['#c084fc', '#e9d5ff', '#ffffff'],
  legendary: ['#fbbf24', '#fde68a', '#ffffff'],
  mythic: ['#ff5f6d', '#ffc371', '#f9f871', '#4ade80', '#60a5fa', '#c084fc'],
};
