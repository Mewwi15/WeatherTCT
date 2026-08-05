# WeatherTCT

A React Native weather application built with Expo SDK 54 and OpenWeatherMap.

## Project structure

```text
App.tsx                         Application entry point
src/app/WeatherApp.tsx          Screen orchestration and application state
src/components/                 Shared UI components
src/navigation/                 Bottom navigation and tab configuration
src/services/weatherApi.ts      Weather API client
src/storage/preferences.ts      Local city and plan persistence
src/types/weather.ts            Shared TypeScript models
src/utils/weather.ts            Weather formatting and theme helpers
server/weather-api.mjs          Development API proxy
assets/                         Weather artwork and application assets
```

## Run the application

```bash
npm install
npm run start
```

Open the project in Expo Go or press `i` in the Expo terminal to launch the iOS Simulator.

## Environment

Copy `.env.example` to `.env.local` and add the OpenWeatherMap API key. Start `npm run api` in one terminal and `npm run start` in another. Local environment files are ignored by Git and must never be committed.
