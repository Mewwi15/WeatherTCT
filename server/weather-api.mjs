import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';

const port = Number(process.env.PORT ?? 3001);
const cache = new Map();
const cacheTtlMs = 5 * 60 * 1000;

function sendJson(response, statusCode, payload, cacheStatus) {
  response.statusCode = statusCode;
  if (cacheStatus) response.setHeader('X-Cache', cacheStatus);
  response.end(JSON.stringify(payload));
}

function loadApiKey() {
  if (process.env.API_KEY) return process.env.API_KEY;

  try {
    const contents = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
    const line = contents.split(/\r?\n/).find((value) => value.startsWith('API_KEY='));
    return line?.slice('API_KEY='.length).trim();
  } catch {
    return undefined;
  }
}

const apiKey = loadApiKey();
if (!apiKey) {
  console.error('API_KEY is missing from .env.local');
  process.exit(1);
}

const server = createServer(async (request, response) => {
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');

  const requestUrl = new URL(request.url ?? '/', `http://${request.headers.host}`);

  if (request.method === 'OPTIONS') {
    response.statusCode = 204;
    response.end();
    return;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/health') {
    sendJson(response, 200, { ok: true, cachedResponses: cache.size });
    return;
  }

  if (request.method !== 'GET' || !['/weather', '/forecast'].includes(requestUrl.pathname)) {
    sendJson(response, 404, { message: 'Not found' });
    return;
  }

  const city = requestUrl.searchParams.get('city')?.trim();
  if (!city || city.length > 80) {
    sendJson(response, 400, {
      message: city ? 'City names must be under 80 characters.' : 'Please provide a city name.',
    });
    return;
  }

  const cacheKey = `${requestUrl.pathname}:${city.toLocaleLowerCase('en-US')}`;
  const cached = cache.get(cacheKey);
  if (cached?.expiresAt > Date.now()) {
    sendJson(response, 200, cached.payload, 'HIT');
    return;
  }
  if (cached) cache.delete(cacheKey);

  try {
    const resource = requestUrl.pathname === '/forecast' ? 'forecast' : 'weather';
    const openWeatherUrl = new URL(`https://api.openweathermap.org/data/2.5/${resource}`);
    openWeatherUrl.searchParams.set('q', city);
    openWeatherUrl.searchParams.set('units', 'metric');
    openWeatherUrl.searchParams.set('appid', apiKey);

    const apiResponse = await fetch(openWeatherUrl, {
      signal: AbortSignal.timeout(8000),
    });
    const data = await apiResponse.json();

    if (!apiResponse.ok) {
      sendJson(response, apiResponse.status, {
        message: data.message ?? 'OpenWeather request failed',
      });
      return;
    }

    if (resource === 'forecast') {
      const days = new Map();
      for (const item of data.list) {
        const localDate = new Date((item.dt + data.city.timezone) * 1000).toISOString().slice(0, 10);
        const current = days.get(localDate) ?? {
          date: localDate,
          minTemperature: item.main.temp_min,
          maxTemperature: item.main.temp_max,
          descriptions: [],
          conditions: [],
          humidityTotal: 0,
          windTotal: 0,
          samples: 0,
        };
        current.minTemperature = Math.min(current.minTemperature, item.main.temp_min);
        current.maxTemperature = Math.max(current.maxTemperature, item.main.temp_max);
        current.descriptions.push(item.weather[0].description);
        current.conditions.push(item.weather[0].main);
        current.humidityTotal += item.main.humidity;
        current.windTotal += item.wind.speed;
        current.samples += 1;
        days.set(localDate, current);
      }

      const mode = (values) => values.sort((a, b) =>
        values.filter((value) => value === b).length - values.filter((value) => value === a).length
      )[0];

      const payload = {
        city: data.city.name,
        country: data.city.country,
        timezone: data.city.timezone,
        hourly: data.list.slice(0, 8).map((item) => ({
          timestamp: item.dt,
          temperature: item.main.temp,
          condition: item.weather[0].main,
          precipitation: Math.round((item.pop ?? 0) * 100),
        })),
        days: [...days.values()].slice(0, 5).map((day) => ({
          date: day.date,
          condition: mode(day.conditions),
          description: mode(day.descriptions),
          minTemperature: day.minTemperature,
          maxTemperature: day.maxTemperature,
          humidity: Math.round(day.humidityTotal / day.samples),
          windSpeed: day.windTotal / day.samples,
        })),
      };
      cache.set(cacheKey, { expiresAt: Date.now() + cacheTtlMs, payload });
      sendJson(response, 200, payload, 'MISS');
      return;
    }

    const payload = {
      city: data.name,
      country: data.sys.country,
      condition: data.weather[0].main,
      description: data.weather[0].description,
      temperature: data.main.temp,
      feelsLike: data.main.feels_like,
      minTemperature: data.main.temp_min,
      maxTemperature: data.main.temp_max,
      humidity: data.main.humidity,
      pressure: data.main.pressure,
      windSpeed: data.wind.speed,
      visibility: data.visibility,
      clouds: data.clouds.all,
      sunrise: data.sys.sunrise,
      sunset: data.sys.sunset,
      timezone: data.timezone,
    };
    cache.set(cacheKey, { expiresAt: Date.now() + cacheTtlMs, payload });
    sendJson(response, 200, payload, 'MISS');
  } catch (error) {
    const timedOut = error?.name === 'TimeoutError';
    sendJson(response, 502, {
      message: timedOut
        ? 'OpenWeather took too long to respond.'
        : 'Unable to connect to OpenWeather.',
    });
  }
});

server.listen(port, '0.0.0.0', () => {
  console.log(`Weather API is running at http://localhost:${port}`);
});
