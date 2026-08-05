import type { Weather } from "../types/weather";

export function formatLocalTime(timestamp: number, timezone: number) {
  return new Date((timestamp + timezone) * 1000).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export function formatDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
  });
}

export function weatherSymbol(condition: string) {
  return (
    {
      Clear: "☀",
      Clouds: "☁",
      Rain: "🌧",
      Drizzle: "🌦",
      Thunderstorm: "⛈",
      Snow: "❄",
      Mist: "≋",
      Fog: "≋",
    }[condition] ?? "◌"
  );
}

export function themeColors(
  condition?: string,
): readonly [string, string, ...string[]] {
  if (condition === "Clear") return ["#10234A", "#28528C", "#E09262"];
  if (["Rain", "Drizzle", "Thunderstorm"].includes(condition ?? "")) {
    return ["#273542", "#475765", "#687480"];
  }
  if (condition === "Snow") return ["#18304A", "#55728F", "#9B86C2"];
  if (condition === "Clouds") return ["#53616D", "#6C7A87", "#5A6876"];
  if (["Mist", "Fog", "Haze"].includes(condition ?? "")) {
    return ["#485866", "#74818A", "#596873"];
  }
  return ["#142637", "#385264", "#71818B"];
}

export function dailyAdvice(weather: Weather) {
  if (weather.condition === "Rain" || weather.condition === "Drizzle") {
    return "Keep an umbrella close. Showers may shape your plans.";
  }
  if (weather.condition === "Thunderstorm") {
    return "Stormy conditions ahead. Indoor plans are the safer choice.";
  }
  if (weather.temperature >= 32) {
    return "A hot day ahead. Stay hydrated and seek shade when you can.";
  }
  if (weather.windSpeed >= 8) {
    return "It is breezy outside. Secure loose items before heading out.";
  }
  if (weather.clouds >= 70) {
    return "A calm, cloudy day with softer light throughout the afternoon.";
  }
  return "Comfortable conditions make today a great day to be outdoors.";
}
