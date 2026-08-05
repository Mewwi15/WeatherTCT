import { Platform } from "react-native";

const defaultApiUrl =
  Platform.OS === "android" ? "http://10.0.2.2:3001" : "http://localhost:3001";

const apiUrl = process.env.EXPO_PUBLIC_WEATHER_API_URL ?? defaultApiUrl;

export async function weatherRequest<T>(path: string): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${apiUrl}${path}`, {
      signal: controller.signal,
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.message ?? "Weather data is unavailable.");
    }
    return result;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("The weather service took too long to respond.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
