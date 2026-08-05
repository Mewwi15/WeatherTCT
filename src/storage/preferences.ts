import AsyncStorage from "@react-native-async-storage/async-storage";
import type { WeatherPlan } from "../types/weather";

const storageKeys = {
  city: "atmos.city",
  favorites: "atmos.favorites",
  plans: "atmos.plans",
} as const;

export type Preferences = {
  city?: string;
  favorites?: string[];
  plans?: WeatherPlan[];
};

export async function loadPreferences(): Promise<Preferences> {
  const [city, favoritesValue, plansValue] = await Promise.all([
    AsyncStorage.getItem(storageKeys.city),
    AsyncStorage.getItem(storageKeys.favorites),
    AsyncStorage.getItem(storageKeys.plans),
  ]);

  const preferences: Preferences = {};
  if (city) preferences.city = city;

  if (favoritesValue) {
    const favorites = JSON.parse(favoritesValue);
    if (
      Array.isArray(favorites) &&
      favorites.every((item) => typeof item === "string")
    ) {
      preferences.favorites = favorites;
    }
  }

  if (plansValue) {
    const plans = JSON.parse(plansValue);
    if (Array.isArray(plans)) preferences.plans = plans;
  }

  return preferences;
}

export async function savePreferences({
  city,
  favorites,
  plans,
}: Required<Preferences>) {
  await Promise.all([
    AsyncStorage.setItem(storageKeys.city, city),
    AsyncStorage.setItem(storageKeys.favorites, JSON.stringify(favorites)),
    AsyncStorage.setItem(storageKeys.plans, JSON.stringify(plans)),
  ]);
}
