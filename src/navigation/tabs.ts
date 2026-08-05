import type { Screen } from "../types/weather";

export type AppTab = {
  screen: Exclude<Screen, "welcome">;
  label: string;
  icon: string;
};

export const appTabs: AppTab[] = [
  { screen: "today", label: "Today", icon: "⌂" },
  { screen: "forecast", label: "Forecast", icon: "≋" },
  { screen: "cities", label: "Cities", icon: "⌖" },
  { screen: "plans", label: "Plans", icon: "◇" },
];
