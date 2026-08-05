export type Screen = "welcome" | "today" | "forecast" | "cities" | "plans";

export type WeatherPlan = {
  id: string;
  title: string;
  city: string;
  note: string;
  createdAt: number;
};

export type Weather = {
  city: string;
  country: string;
  condition: string;
  description: string;
  temperature: number;
  feelsLike: number;
  minTemperature: number;
  maxTemperature: number;
  humidity: number;
  pressure: number;
  windSpeed: number;
  visibility: number;
  clouds: number;
  sunrise: number;
  sunset: number;
  timezone: number;
};

export type ForecastDay = {
  date: string;
  condition: string;
  description: string;
  minTemperature: number;
  maxTemperature: number;
  humidity: number;
  windSpeed: number;
};

export type HourlyWeather = {
  timestamp: number;
  temperature: number;
  condition: string;
  precipitation: number;
};

export type Forecast = {
  city: string;
  country: string;
  timezone: number;
  hourly: HourlyWeather[];
  days: ForecastDay[];
};
