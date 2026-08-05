import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

type Screen = "welcome" | "today" | "forecast" | "cities" | "plans";

type WeatherPlan = {
  id: string;
  title: string;
  city: string;
  note: string;
  createdAt: number;
};

type Weather = {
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

type ForecastDay = {
  date: string;
  condition: string;
  description: string;
  minTemperature: number;
  maxTemperature: number;
  humidity: number;
  windSpeed: number;
};

type HourlyWeather = {
  timestamp: number;
  temperature: number;
  condition: string;
  precipitation: number;
};
type Forecast = {
  city: string;
  country: string;
  timezone: number;
  hourly: HourlyWeather[];
  days: ForecastDay[];
};

const defaultApiUrl =
  Platform.OS === "android" ? "http://10.0.2.2:3001" : "http://localhost:3001";
const apiUrl = process.env.EXPO_PUBLIC_WEATHER_API_URL ?? defaultApiUrl;
const storageKeys = {
  city: "atmos.city",
  favorites: "atmos.favorites",
  plans: "atmos.plans",
};

export default function App() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [city, setCity] = useState("Bangkok");
  const [weather, setWeather] = useState<Weather | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [favorites, setFavorites] = useState([
    "Bangkok",
    "Chiang Mai",
    "Tokyo",
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [plans, setPlans] = useState<WeatherPlan[]>([]);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [savedCity, savedFavorites, savedPlans] = await Promise.all([
          AsyncStorage.getItem(storageKeys.city),
          AsyncStorage.getItem(storageKeys.favorites),
          AsyncStorage.getItem(storageKeys.plans),
        ]);
        if (savedCity) setCity(savedCity);
        if (savedFavorites) {
          const parsed = JSON.parse(savedFavorites);
          if (Array.isArray(parsed) && parsed.every((item) => typeof item === "string")) {
            setFavorites(parsed);
          }
        }
        if (savedPlans) {
          const parsed = JSON.parse(savedPlans);
          if (Array.isArray(parsed)) setPlans(parsed);
        }
      } catch {
        // Storage should never prevent the app from opening.
      } finally {
        setHydrated(true);
      }
    };
    hydrate();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(storageKeys.city, city).catch(() => undefined);
    AsyncStorage.setItem(storageKeys.favorites, JSON.stringify(favorites)).catch(
      () => undefined,
    );
    AsyncStorage.setItem(storageKeys.plans, JSON.stringify(plans)).catch(
      () => undefined,
    );
  }, [city, favorites, hydrated, plans]);

  useEffect(() => {
    if (hydrated && screen !== "welcome" && !weather && !loading) loadToday(city);
    // Run only when local preferences have finished loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const request = async <T,>(path: string): Promise<T> => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(`${apiUrl}${path}`, {
        signal: controller.signal,
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.message ?? "Weather data is unavailable.");
      return result;
    } catch (caught) {
      if (caught instanceof Error && caught.name === "AbortError") {
        throw new Error("The weather service took too long to respond.");
      }
      throw caught;
    } finally {
      clearTimeout(timeout);
    }
  };

  const loadToday = async (requestedCity = city) => {
    const query = requestedCity.trim();
    if (!query) return setError("Enter a city to continue.");
    Keyboard.dismiss();
    setLoading(true);
    setError("");
    try {
      const [currentResult, forecastResult] = await Promise.all([
        request<Weather>(`/weather?city=${encodeURIComponent(query)}`),
        request<Forecast>(`/forecast?city=${encodeURIComponent(query)}`),
      ]);
      setWeather(currentResult);
      setForecast(forecastResult);
      setCity(currentResult.city);
      setLastUpdated(new Date());
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to reach the weather service.",
      );
    } finally {
      setLoading(false);
    }
  };

  const loadForecast = async () => {
    setLoading(true);
    setError("");
    try {
      setForecast(
        await request<Forecast>(`/forecast?city=${encodeURIComponent(city)}`),
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to reach the weather service.",
      );
    } finally {
      setLoading(false);
    }
  };

  const openToday = () => {
    setScreen("today");
    if (!weather) loadToday(city);
  };

  const openForecast = () => {
    setScreen("forecast");
    if (!forecast) loadForecast();
  };

  const selectCity = (name: string) => {
    setCity(name);
    setScreen("today");
    loadToday(name);
  };

  const gradient =
    screen === "today"
      ? themeColors(weather?.condition)
      : screen === "welcome"
        ? (["#142637", "#385264", "#71818B"] as const)
        : (["#101923", "#182A37", "#243A48"] as const);

  return (
    <SafeAreaProvider>
      <LinearGradient colors={gradient} style={styles.background}>
        <StatusBar style="light" />
        {screen === "today" && (
          <>
            <RealisticWeatherBackdrop condition={weather?.condition} />
            <AmbientBackdrop condition={weather?.condition} />
          </>
        )}
        <SafeAreaView style={styles.safeArea}>
          {!hydrated ? (
            <Loading />
          ) : screen === "welcome" ? (
          <WelcomeScreen onStart={openToday} />
        ) : (
          <>
            <ScrollView
              contentContainerStyle={styles.container}
              keyboardShouldPersistTaps="handled"
            >
              <Animated.View key={screen} entering={FadeInDown.duration(320)}>
              {screen === "today" ? (
                <TodayScreen
                  city={city}
                  error={error}
                  loading={loading}
                  onChangeCity={setCity}
                  onRetry={() => loadToday()}
                  onSearch={() => loadToday()}
                  lastUpdated={lastUpdated}
                  forecast={forecast}
                  weather={weather}
                />
              ) : screen === "forecast" ? (
                <ForecastScreen
                  error={error}
                  forecast={forecast}
                  loading={loading}
                  onRetry={loadForecast}
                  weather={weather}
                />
              ) : screen === "cities" ? (
                <CitiesScreen
                  city={city}
                  favorites={favorites}
                  weather={weather}
                  onAdd={(name) =>
                    setFavorites((items) =>
                      items.includes(name) ? items : [...items, name],
                    )
                  }
                  onRemove={(name) =>
                    setFavorites((items) =>
                      items.filter((item) => item !== name),
                    )
                  }
                  onSelect={selectCity}
                />
              ) : (
                <PlansScreen
                  plans={plans}
                  onCreate={(input) =>
                    setPlans((items) => [
                      {
                        ...input,
                        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                        createdAt: Date.now(),
                      },
                      ...items,
                    ])
                  }
                  onDelete={(id) =>
                    setPlans((items) => items.filter((item) => item.id !== id))
                  }
                  onUpdate={(id, input) =>
                    setPlans((items) =>
                      items.map((item) =>
                        item.id === id ? { ...item, ...input } : item,
                      ),
                    )
                  }
                />
              )}
              </Animated.View>
            </ScrollView>
            <BottomNav
              current={screen}
              onCities={() => setScreen("cities")}
              onForecast={openForecast}
              onPlans={() => setScreen("plans")}
              onToday={() => setScreen("today")}
            />
          </>
        )}
        </SafeAreaView>
      </LinearGradient>
    </SafeAreaProvider>
  );
}

//Pongsakorn Srisakat TCT2 DERA
//Kittipath Inarree TCT2 DERA
function WelcomeScreen({ onStart }: { onStart: () => void }) {
  return (
    <View style={styles.welcome}>
      <View style={styles.welcomeGlow} />
      <Text style={styles.welcomeKicker}>YOUR DAILY SKY</Text>
      <WelcomeHero />
      <View style={styles.welcomeCopy}>
        <Text style={styles.welcomeTitle}>Weather</Text>
        <Text style={styles.welcomeAccent}>Forecasts</Text>
        <Text style={styles.welcomeBody}>
          Clear conditions, thoughtful details, and a calmer way to plan your
          day.
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onStart}
        style={({ pressed }) => [styles.startButton, pressed && styles.pressed]}
      >
        <Text style={styles.startButtonText}>Get Started</Text>
        <Text style={styles.startArrow}>→</Text>
      </Pressable>
    </View>
  );
}

function WelcomeHero() {
  const float = useSharedValue(0);

  useEffect(() => {
    float.value = withRepeat(
      withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(float);
  }, [float]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(float.value, [0, 1], [-6, 8]) },
      { rotate: `${interpolate(float.value, [0, 1], [-1.2, 1.2])}deg` },
      { scale: interpolate(float.value, [0, 1], [0.985, 1.015]) },
    ],
  }));

  return (
    <View style={styles.welcomeVisual}>
      <View style={styles.heroHaloOuter} />
      <View style={styles.heroHaloInner} />
      <View style={[styles.orbitDot, styles.orbitDotOne]} />
      <View style={[styles.orbitDot, styles.orbitDotTwo]} />
      <View style={[styles.orbitDot, styles.orbitDotThree]} />
      <Animated.Image
        source={require("./assets/weather-hero-v2.png")}
        style={[styles.welcomeImage, floatStyle]}
      />
    </View>
  );
}

//Pongsakorn Srisakat TCT2 DERA
//Kittipath Inarree TCT2 DERA
function TodayScreen({
  city,
  weather,
  forecast,
  loading,
  error,
  onChangeCity,
  onSearch,
  onRetry,
  lastUpdated,
}: {
  city: string;
  weather: Weather | null;
  forecast: Forecast | null;
  loading: boolean;
  error: string;
  onChangeCity: (value: string) => void;
  onSearch: () => void;
  onRetry: () => void;
  lastUpdated: Date | null;
}) {
  const [showSearch, setShowSearch] = useState(false);

  return (
    <>
      <View style={styles.todayTopBar}>
        <Pressable
          accessibilityLabel="Search for another city"
          onPress={() => setShowSearch((visible) => !visible)}
          style={styles.todayCircleButton}
        >
          <Text style={styles.todayCircleIcon}>⌕</Text>
        </Pressable>
        <Text style={styles.todayTopLabel}>MY LOCATION</Text>
        <Pressable
          accessibilityLabel="Refresh weather"
          onPress={onRetry}
          style={styles.todayCircleButton}
        >
          <Text style={styles.todayCircleIcon}>↻</Text>
        </Pressable>
      </View>
      {showSearch && (
        <Animated.View entering={FadeInDown.duration(220)}>
          <Search city={city} onChange={onChangeCity} onSearch={onSearch} />
        </Animated.View>
      )}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorCard message={error} onRetry={onRetry} />
      ) : weather ? (
        <>
          <View style={styles.appleWeatherHero}>
            <Text style={styles.appleLocation}>{weather.city}</Text>
            <Text style={styles.appleCountry}>{weather.country}</Text>
            <View style={styles.appleTemperatureRow}>
              <Text style={styles.appleTemperature}>
                {Math.round(weather.temperature)}
              </Text>
              <Text style={styles.appleDegree}>°</Text>
            </View>
            <Text style={styles.appleCondition}>{weather.description}</Text>
            <Text style={styles.appleRange}>
              H: {Math.round(weather.maxTemperature)}°  L:{" "}
              {Math.round(weather.minTemperature)}°
            </Text>
            <Text style={styles.appleFeels}>
              Feels like {Math.round(weather.feelsLike)}°
            </Text>
            <Text style={styles.appleUpdated}>
              {lastUpdated
                ? `Updated ${lastUpdated.toLocaleTimeString("en-US", {
                    hour: "numeric",
                    minute: "2-digit",
                  })}`
                : "Live conditions"}
            </Text>
          </View>
          {forecast && (
            <>
              <View style={[styles.glassCard, styles.appleForecastCard]}>
                <Text style={styles.appleForecastMessage}>
                  {dailyAdvice(weather)}
                </Text>
                <View style={styles.appleCardDivider} />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.appleHourlyList}
                >
                  {forecast.hourly.map((hour, index) => (
                    <View key={hour.timestamp} style={styles.appleHourItem}>
                      <Text style={styles.appleHourTime}>
                        {index === 0
                          ? "Now"
                          : formatLocalTime(hour.timestamp, forecast.timezone)}
                      </Text>
                      <Text style={styles.appleHourSymbol}>
                        {weatherSymbol(hour.condition)}
                      </Text>
                      {!!hour.precipitation && (
                        <Text style={styles.appleRainChance}>
                          {hour.precipitation}%
                        </Text>
                      )}
                      <Text style={styles.appleHourTemp}>
                        {Math.round(hour.temperature)}°
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </View>
              <View style={[styles.glassCard, styles.appleDailyCard]}>
                <Text style={styles.appleCardTitle}>▦  5-DAY FORECAST</Text>
                <View style={styles.appleCardDivider} />
                {forecast.days.map((day, index) => (
                  <View key={day.date} style={styles.appleDayRow}>
                    <Text style={styles.appleDayName}>
                      {index === 0 ? "Today" : formatDay(day.date)}
                    </Text>
                    <View style={styles.appleDayWeather}>
                      <Text style={styles.appleDaySymbol}>
                        {weatherSymbol(day.condition)}
                      </Text>
                      <Text style={styles.appleDayRain}>{day.humidity}%</Text>
                    </View>
                    <Text style={styles.appleDayMin}>
                      {Math.round(day.minTemperature)}°
                    </Text>
                    <View style={styles.appleTempTrack}>
                      <LinearGradient
                        colors={["#55C7F2", "#FFD05C", "#FF7B45"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.appleTempFill}
                      />
                    </View>
                    <Text style={styles.appleDayMax}>
                      {Math.round(day.maxTemperature)}°
                    </Text>
                  </View>
                ))}
              </View>
            </>
          )}
          <Text style={styles.sectionTitle}>Today's highlights</Text>
          <View style={styles.grid}>
            <MetricCard
              icon="💧"
              label="Humidity"
              value={`${weather.humidity}%`}
              accent="#5AD9F8"
            />
            <MetricCard
              icon="〰"
              label="Wind speed"
              value={`${weather.windSpeed.toFixed(1)} m/s`}
              accent="#C6B5FF"
            />
            <MetricCard
              icon="◉"
              label="Pressure"
              value={`${weather.pressure} hPa`}
              accent="#F3CD4E"
            />
            <MetricCard
              icon="☁"
              label="Cloud cover"
              value={`${weather.clouds}%`}
              accent="#E4E7F3"
            />
          </View>
          <View style={[styles.glassCard, styles.sunCard]}>
            <SunItem
              icon="☀"
              label="Sunrise"
              time={formatLocalTime(weather.sunrise, weather.timezone)}
            />
            <View style={styles.sunDivider} />
            <SunItem
              icon="◒"
              label="Sunset"
              time={formatLocalTime(weather.sunset, weather.timezone)}
            />
          </View>
        </>
      ) : null}
    </>
  );
}

//Pongsakorn Srisakat TCT2 DERA
//Kittipath Inarree TCT2 DERA
function ForecastScreen({
  forecast,
  weather,
  loading,
  error,
  onRetry,
}: {
  forecast: Forecast | null;
  weather: Weather | null;
  loading: boolean;
  error: string;
  onRetry: () => void;
}) {
  return (
    <>
      <Header eyebrow="PLAN AHEAD" title="Forecast" />
      {weather && (
        <LinearGradient
          colors={["rgba(76,96,112,0.78)", "rgba(31,47,61,0.80)"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.forecastSummary}
        >
          <View>
            <Text style={styles.summaryEyebrow}>CURRENT CONDITIONS</Text>
            <Text style={styles.city}>{weather.city}</Text>
            <Text style={styles.country}>
              {weather.country} · Five-day outlook
            </Text>
          </View>
          <View style={styles.summaryWeather}>
            <Text style={styles.summarySymbol}>
              {weatherSymbol(weather.condition)}
            </Text>
            <Text style={styles.summaryTemp}>
              {Math.round(weather.temperature)}°
            </Text>
          </View>
        </LinearGradient>
      )}
      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorCard message={error} onRetry={onRetry} />
      ) : forecast ? (
        <>
          <Text style={styles.sectionTitle}>5-Day Forecast</Text>
          <View style={[styles.glassCard, styles.forecastCard]}>
            {forecast.days.map((day, index) => (
              <View
                key={day.date}
                style={[
                  styles.forecastRow,
                  index < forecast.days.length - 1 && styles.forecastBorder,
                ]}
              >
                <View style={styles.dayBlock}>
                  <Text style={styles.dayName}>
                    {index === 0 ? "Today" : formatDay(day.date)}
                  </Text>
                  <Text style={styles.dayDescription}>{day.description}</Text>
                </View>
                <Text style={styles.weatherSymbol}>
                  {weatherSymbol(day.condition)}
                </Text>
                <View style={styles.rangeBlock}>
                  <Text style={styles.maxTemp}>
                    {Math.round(day.maxTemperature)}°
                  </Text>
                  <Text style={styles.minTemp}>
                    {Math.round(day.minTemperature)}°
                  </Text>
                </View>
              </View>
            ))}
          </View>
          <Text style={styles.sectionTitle}>Weather insights</Text>
          <View style={styles.grid}>
            <MetricCard
              icon="◉"
              label="Air pressure"
              value={`${weather?.pressure ?? "--"} hPa`}
              accent="#F3CD4E"
            />
            <MetricCard
              icon="☀"
              label="Visibility"
              value={`${((weather?.visibility ?? 0) / 1000).toFixed(1)} km`}
              accent="#FDBB72"
            />
          </View>
          <View style={[styles.glassCard, styles.insightCard]}>
            <Text style={styles.insightKicker}>WEEK AHEAD</Text>
            <Text style={styles.insightTitle}>Keep an umbrella nearby</Text>
            <Text style={styles.insightBody}>
              Conditions can change throughout the day. Check back before
              heading out.
            </Text>
          </View>
        </>
      ) : null}
    </>
  );
}

//Pongsakorn Srisakat TCT2 DERA
//Kittipath Inarree TCT2 DERA
function CitiesScreen({
  city,
  favorites,
  weather,
  onAdd,
  onRemove,
  onSelect,
}: {
  city: string;
  favorites: string[];
  weather: Weather | null;
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
  onSelect: (name: string) => void;
}) {
  const [query, setQuery] = useState("");
  const addCity = () => {
    const name = query.trim();
    if (!name) return;
    onAdd(name);
    setQuery("");
  };

  return (
    <>
      <Header eyebrow="SAVED LOCATIONS" title="Weather" />
      <Text style={styles.citiesIntro}>
        Keep every place you care about within reach.
      </Text>
      <View style={styles.citySearchBar}>
        <Text style={styles.citySearchIcon}>⌕</Text>
        <TextInput
          accessibilityLabel="Add a city"
          autoCapitalize="words"
          onChangeText={setQuery}
          onSubmitEditing={addCity}
          placeholder="Search and add a city"
          placeholderTextColor="#AAA6C8"
          returnKeyType="done"
          style={styles.citySearchInput}
          value={query}
        />
        <Pressable
          accessibilityRole="button"
          onPress={addCity}
          style={({ pressed }) => [
            styles.cityAddButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.cityAddButtonText}>＋</Text>
        </Pressable>
      </View>
      <View style={styles.citySectionHeader}>
        <Text style={styles.sectionTitle}>My locations</Text>
        <Text style={styles.cityCount}>{favorites.length}</Text>
      </View>
      <View style={styles.cityList}>
        {favorites.length === 0 && (
          <View style={[styles.glassCard, styles.emptyCard]}>
            <Text style={styles.emptyTitle}>No saved cities yet</Text>
            <Text style={styles.emptyText}>
              Add a city above to keep its forecast one tap away.
            </Text>
          </View>
        )}
        {favorites.map((name) => {
          const active = city.toLowerCase() === name.toLowerCase();
          return (
          <Pressable
            accessibilityRole="button"
            key={name}
            onPress={() => onSelect(name)}
            style={({ pressed }) => [styles.cityCard, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={
                active
                  ? ["rgba(88,132,157,0.94)", "rgba(36,70,91,0.96)"]
                  : ["rgba(62,80,94,0.82)", "rgba(29,45,58,0.90)"]
              }
              end={{ x: 1, y: 1 }}
              start={{ x: 0, y: 0 }}
              style={styles.cityCardGradient}
            >
              <View style={styles.cityCardGlow} />
              <View style={styles.cityCardHeader}>
                <View style={styles.cityLocationPill}>
                  <Text style={styles.cityLocationPillText}>
                    {active ? "⌖ CURRENT" : "SAVED"}
                  </Text>
                </View>
                <Pressable
                  accessibilityLabel={`Remove ${name}`}
                  hitSlop={10}
                  onPress={(event) => {
                    event.stopPropagation();
                    onRemove(name);
                  }}
                  style={styles.cityMoreButton}
                >
                  <Text style={styles.cityMoreText}>×</Text>
                </Pressable>
              </View>
              <View style={styles.cityCardMain}>
                <View style={styles.cityCardCopy}>
                  <Text style={styles.cityCardName}>{name}</Text>
                  <Text style={styles.cityCardMeta}>
                    {active && weather
                      ? `${weather.country} · ${weather.description}`
                      : "Tap to load live weather"}
                  </Text>
                </View>
                {active && weather ? (
                  <View style={styles.cityCardWeather}>
                    <Text style={styles.cityCardTemp}>
                      {Math.round(weather.temperature)}°
                    </Text>
                    <Text style={styles.cityCardRange}>
                      H:{Math.round(weather.maxTemperature)}°  L:{Math.round(weather.minTemperature)}°
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.cityCardArrow}>→</Text>
                )}
              </View>
            </LinearGradient>
          </Pressable>
          );
        })}
      </View>
    </>
  );
}

//Pongsakorn Srisakat TCT2 DERA
//Kittipath Inarree TCT2 DERA
function PlansScreen({
  plans,
  onCreate,
  onUpdate,
  onDelete,
}: {
  plans: WeatherPlan[];
  onCreate: (input: Pick<WeatherPlan, "title" | "city" | "note">) => void;
  onUpdate: (
    id: string,
    input: Pick<WeatherPlan, "title" | "city" | "note">,
  ) => void;
  onDelete: (id: string) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [planCity, setPlanCity] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState("");

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setPlanCity("");
    setNote("");
    setFormError("");
  };

  const submit = () => {
    const input = {
      title: title.trim(),
      city: planCity.trim(),
      note: note.trim(),
    };
    if (!input.title || !input.city) {
      setFormError("Plan name and city are required.");
      return;
    }
    editingId ? onUpdate(editingId, input) : onCreate(input);
    Keyboard.dismiss();
    resetForm();
  };

  const edit = (plan: WeatherPlan) => {
    setEditingId(plan.id);
    setTitle(plan.title);
    setPlanCity(plan.city);
    setNote(plan.note);
    setFormError("");
  };

  const remove = (plan: WeatherPlan) => {
    Alert.alert(
      "Delete this plan?",
      `“${plan.title}” will be removed from your plans.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            onDelete(plan.id);
            if (editingId === plan.id) resetForm();
          },
        },
      ],
    );
  };

  return (
    <>
      <Header eyebrow="PLAN WITH THE SKY" title="Weather Plans" />
      <Text style={styles.citiesIntro}>
        Create weather-aware plans for trips, events, and days outdoors.
      </Text>

      <LinearGradient
        colors={["rgba(72,96,112,0.82)", "rgba(30,46,59,0.88)"]}
        style={styles.planForm}
      >
        <View style={styles.planFormHeader}>
          <View>
            <Text style={styles.planFormKicker}>
              {editingId ? "EDITING PLAN" : "NEW PLAN"}
            </Text>
            <Text style={styles.planFormTitle}>
              {editingId ? "Update your plan" : "What are you planning?"}
            </Text>
          </View>
          <View style={styles.planFormIcon}>
            <Text style={styles.planFormIconText}>{editingId ? "✎" : "＋"}</Text>
          </View>
        </View>
        <TextInput
          accessibilityLabel="Plan name"
          onChangeText={setTitle}
          placeholder="Plan name"
          placeholderTextColor="#9F9ABA"
          style={styles.planInput}
          value={title}
        />
        <TextInput
          accessibilityLabel="Plan city"
          autoCapitalize="words"
          onChangeText={setPlanCity}
          placeholder="City"
          placeholderTextColor="#9F9ABA"
          style={styles.planInput}
          value={planCity}
        />
        <TextInput
          accessibilityLabel="Plan notes"
          multiline
          onChangeText={setNote}
          placeholder="Notes, activities, or reminders..."
          placeholderTextColor="#9F9ABA"
          style={[styles.planInput, styles.planNoteInput]}
          textAlignVertical="top"
          value={note}
        />
        {!!formError && <Text style={styles.planError}>{formError}</Text>}
        <View style={styles.planFormActions}>
          {editingId && (
            <Pressable onPress={resetForm} style={styles.planCancelButton}>
              <Text style={styles.planCancelText}>Cancel</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={submit}
            style={({ pressed }) => [
              styles.planSaveButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.planSaveText}>
              {editingId ? "Save Changes" : "Create Plan"}
            </Text>
            <Text style={styles.planSaveArrow}>→</Text>
          </Pressable>
        </View>
      </LinearGradient>

      <View style={styles.planSectionHeader}>
        <Text style={styles.sectionTitle}>Your plans</Text>
        <Text style={styles.planCount}>{plans.length}</Text>
      </View>
      <View style={styles.planList}>
        {plans.length === 0 ? (
          <View style={[styles.glassCard, styles.planEmptyCard]}>
            <Text style={styles.planEmptyIcon}>◇</Text>
            <Text style={styles.emptyTitle}>Your sky is wide open</Text>
            <Text style={styles.emptyText}>
              Create your first plan and keep every weather-ready idea nearby.
            </Text>
          </View>
        ) : (
          plans.map((plan, index) => (
            <View key={plan.id} style={[styles.glassCard, styles.planCard]}>
              <View style={styles.planCardTop}>
                <View style={styles.planIndex}>
                  <Text style={styles.planIndexText}>
                    {String(index + 1).padStart(2, "0")}
                  </Text>
                </View>
                <View style={styles.planCardCopy}>
                  <Text style={styles.planCardTitle}>{plan.title}</Text>
                  <Text style={styles.planCardCity}>⌖ {plan.city}</Text>
                </View>
              </View>
              {!!plan.note && <Text style={styles.planCardNote}>{plan.note}</Text>}
              <View style={styles.planCardFooter}>
                <Text style={styles.planCreated}>
                  Added {new Date(plan.createdAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </Text>
                <View style={styles.planCardActions}>
                  <Pressable onPress={() => edit(plan)} style={styles.planEditButton}>
                    <Text style={styles.planEditText}>Edit</Text>
                  </Pressable>
                  <Pressable
                    accessibilityLabel={`Delete ${plan.title}`}
                    onPress={() => remove(plan)}
                    style={styles.planDeleteButton}
                  >
                    <Text style={styles.planDeleteText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ))
        )}
      </View>
    </>
  );
}

function Header({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.topBar}>
      <View>
        <Text style={styles.kicker}>{eyebrow}</Text>
        <Text style={styles.brand}>{title}</Text>
        <Text style={styles.headerDate}>
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}
        </Text>
      </View>
    </View>
  );
}

function Search({
  city,
  onChange,
  onSearch,
}: {
  city: string;
  onChange: (value: string) => void;
  onSearch: () => void;
}) {
  return (
    <View style={styles.searchBar}>
      <Text style={styles.searchIcon}>⌕</Text>
      <TextInput
        accessibilityLabel="City name"
        autoCapitalize="words"
        onChangeText={onChange}
        onSubmitEditing={onSearch}
        placeholder="Search for a city..."
        placeholderTextColor="#AAA6C8"
        returnKeyType="search"
        style={styles.input}
        value={city}
      />
      <Pressable
        accessibilityLabel="Search weather"
        onPress={onSearch}
        style={({ pressed }) => [
          styles.searchButton,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.searchButtonText}>→</Text>
      </Pressable>
    </View>
  );
}

function BottomNav({
  current,
  onToday,
  onForecast,
  onCities,
  onPlans,
}: {
  current: Screen;
  onToday: () => void;
  onForecast: () => void;
  onCities: () => void;
  onPlans: () => void;
}) {
  const tabs: Array<{
    screen: Exclude<Screen, "welcome">;
    label: string;
    icon: string;
    onPress: () => void;
  }> = [
    { screen: "today", label: "Today", icon: "⌂", onPress: onToday },
    { screen: "forecast", label: "Forecast", icon: "≋", onPress: onForecast },
    { screen: "cities", label: "Cities", icon: "⌖", onPress: onCities },
    { screen: "plans", label: "Plans", icon: "◇", onPress: onPlans },
  ];

  return (
    <View style={styles.nav}>
      {tabs.map((tab) => {
        const active = current === tab.screen;
        return (
          <Pressable
            accessibilityLabel={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            key={tab.screen}
            onPress={tab.onPress}
            style={({ pressed }) => [
              styles.navItem,
              active && styles.navItemActive,
              pressed && styles.navItemPressed,
            ]}
          >
            {active && <View style={styles.navActiveMarker} />}
            <Text style={[styles.navIcon, active && styles.navActive]}>
              {tab.icon}
            </Text>
            <Text style={[styles.navLabel, active && styles.navActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function AmbientBackdrop({ condition }: { condition?: string }) {
  const motion = useSharedValue(0);

  useEffect(() => {
    motion.value = withRepeat(
      withTiming(1, {
        duration: condition === "Thunderstorm" ? 1300 : 5000,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
    return () => cancelAnimation(motion);
  }, [condition, motion]);

  const fallStyle = useAnimatedStyle(() => ({
    opacity: interpolate(motion.value, [0, 0.12, 0.88, 1], [0, 0.55, 0.55, 0]),
    transform: [{ translateY: interpolate(motion.value, [0, 1], [-90, 900]) }],
  }));
  const rainy = ["Rain", "Drizzle", "Thunderstorm"].includes(condition ?? "");

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!condition && (
        <>
          <View style={styles.ambientOrbTop} />
          <View style={styles.ambientOrbBottom} />
          <View style={styles.ambientLine} />
        </>
      )}
      {rainy && (
        <Animated.View style={[styles.backgroundWeatherFall, fallStyle]}>
          {[16, 64, 118, 181, 246, 302, 362].map((left, index) => (
            <View
              key={left}
              style={[
                styles.backgroundRain,
                { left, top: (index % 3) * 96 },
              ]}
            />
          ))}
        </Animated.View>
      )}
      {condition === "Snow" && (
        <Animated.View style={[styles.backgroundWeatherFall, fallStyle]}>
          {[24, 78, 139, 204, 270, 336].map((left, index) => (
            <Text
              key={left}
              style={[styles.backgroundSnow, { left, top: (index % 3) * 110 }]}
            >
              •
            </Text>
          ))}
        </Animated.View>
      )}
    </View>
  );
}

function RealisticWeatherBackdrop({ condition }: { condition?: string }) {
  const clear = condition === "Clear";
  const hasCloudLayer = [
    "Clouds",
    "Rain",
    "Drizzle",
    "Thunderstorm",
    "Mist",
    "Fog",
    "Haze",
    "Snow",
    "Smoke",
    "Dust",
    "Sand",
    "Ash",
    "Squall",
    "Tornado",
  ].includes(condition ?? "");

  if (!clear && !hasCloudLayer) return null;

  const stormy = ["Rain", "Drizzle", "Thunderstorm"].includes(condition ?? "");
  return (
    <ImageBackground
      blurRadius={condition === "Mist" || condition === "Fog" ? 3 : 0}
      imageStyle={{ opacity: clear ? 0.88 : stormy ? 0.82 : 0.74 }}
      resizeMode="cover"
      source={
        clear
          ? require("./assets/weather-clear-realistic-v1.png")
          : require("./assets/weather-clouds-realistic-v1.png")
      }
      style={StyleSheet.absoluteFill}
    >
      <LinearGradient
        colors={
          clear
            ? ["rgba(15,78,130,0.04)", "rgba(16,74,118,0.34)"]
            : stormy
            ? ["rgba(17,28,39,0.24)", "rgba(28,41,55,0.60)"]
            : ["rgba(54,72,88,0.08)", "rgba(44,58,72,0.48)"]
        }
        style={StyleSheet.absoluteFill}
      />
    </ImageBackground>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.heroStat}>
      <Text style={styles.heroStatValue}>{value}</Text>
      <Text style={styles.heroStatLabel}>{label}</Text>
    </View>
  );
}

function AnimatedWeather({ condition }: { condition: string }) {
  const drift = useSharedValue(0);
  const pulse = useSharedValue(0);
  const fall = useSharedValue(0);
  const flash = useSharedValue(0);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      -1,
      true,
    );
    fall.value = withRepeat(
      withTiming(1, { duration: 950, easing: Easing.linear }),
      -1,
      false,
    );
    flash.value = withRepeat(
      withSequence(
        withDelay(1700, withTiming(1, { duration: 90 })),
        withTiming(0, { duration: 130 }),
        withDelay(2200, withTiming(0, { duration: 1 })),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(drift);
      cancelAnimation(pulse);
      cancelAnimation(fall);
      cancelAnimation(flash);
    };
  }, [drift, fall, flash, pulse]);

  const floatStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(drift.value, [0, 1], [-4, 5]) },
      { translateX: interpolate(drift.value, [0, 1], [-5, 5]) },
    ],
  }));
  const sunStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.78, 1]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [0.96, 1.05]) }],
  }));
  const fallingStyle = useAnimatedStyle(() => ({
    opacity: interpolate(fall.value, [0, 0.15, 0.82, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(fall.value, [0, 1], [-6, 36]) }],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  const isClear = condition === "Clear";
  const isRain = ["Rain", "Drizzle", "Thunderstorm"].includes(condition);
  const isStorm = condition === "Thunderstorm";
  const isSnow = condition === "Snow";
  const isMist = ["Mist", "Fog", "Haze"].includes(condition);
  const cloudColor = isStorm ? "#9BA5C4" : "#F6F4FF";

  return (
    <View
      accessibilityLabel={`${condition} animated weather`}
      style={styles.weatherAnimation}
    >
      {(isClear || condition === "Clouds") && (
        <Animated.View style={[styles.sun, sunStyle]}>
          <View style={styles.sunCore} />
        </Animated.View>
      )}
      {isMist ? (
        <Animated.View style={[styles.mistGroup, floatStyle]}>
          <View style={[styles.mistLine, { width: 150 }]} />
          <View style={[styles.mistLine, { marginLeft: 32, width: 120 }]} />
          <View style={[styles.mistLine, { width: 165 }]} />
        </Animated.View>
      ) : (
        !isClear && (
          <Animated.View style={[styles.cloud, floatStyle]}>
            <View style={[styles.cloudBase, { backgroundColor: cloudColor }]} />
            <View
              style={[styles.cloudPuffLarge, { backgroundColor: cloudColor }]}
            />
            <View
              style={[styles.cloudPuffSmall, { backgroundColor: cloudColor }]}
            />
          </Animated.View>
        )
      )}
      {isRain && (
        <Animated.View style={[styles.precipitation, fallingStyle]}>
          <View style={[styles.rainDrop, { left: 38 }]} />
          <View style={[styles.rainDrop, { left: 88, top: 8 }]} />
          <View style={[styles.rainDrop, { left: 138 }]} />
        </Animated.View>
      )}
      {isSnow && (
        <Animated.View style={[styles.precipitation, fallingStyle]}>
          <Text style={[styles.snowflake, { left: 28 }]}>✦</Text>
          <Text style={[styles.snowflake, { left: 86, top: 12 }]}>✦</Text>
          <Text style={[styles.snowflake, { left: 142 }]}>✦</Text>
        </Animated.View>
      )}
      {isStorm && (
        <Animated.Text style={[styles.lightning, flashStyle]}>ϟ</Animated.Text>
      )}
      {isClear && (
        <Animated.Text style={[styles.clearSparkle, floatStyle]}>
          ✦
        </Animated.Text>
      )}
    </View>
  );
}

function Loading() {
  return (
    <View style={styles.stateCard}>
      <ActivityIndicator color="#F3CD4E" size="large" />
      <Text style={styles.stateText}>Reading the sky...</Text>
    </View>
  );
}
function ErrorCard({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={[styles.glassCard, styles.errorCard]}>
      <Text style={styles.errorIcon}>☂</Text>
      <Text style={styles.errorTitle}>Weather unavailable</Text>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} style={styles.retryButton}>
        <Text style={styles.retryText}>Try again</Text>
      </Pressable>
    </View>
  );
}
function MetricCard({
  icon,
  label,
  value,
  accent,
}: {
  icon: string;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <View style={[styles.glassCard, styles.metricCard]}>
      <Text style={[styles.metricIcon, { color: accent }]}>{icon}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}
function SunItem({
  icon,
  label,
  time,
}: {
  icon: string;
  label: string;
  time: string;
}) {
  return (
    <View style={styles.sunItem}>
      <Text style={styles.sunIcon}>{icon}</Text>
      <View>
        <Text style={styles.metricLabel}>{label}</Text>
        <Text style={styles.sunTime}>{time}</Text>
      </View>
    </View>
  );
}

function formatLocalTime(timestamp: number, timezone: number) {
  return new Date((timestamp + timezone) * 1000).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  });
}
function formatDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
  });
}
function weatherSymbol(condition: string) {
  return (
    (
      {
        Clear: "☀",
        Clouds: "☁",
        Rain: "🌧",
        Drizzle: "🌦",
        Thunderstorm: "⛈",
        Snow: "❄",
        Mist: "≋",
        Fog: "≋",
      } as Record<string, string>
    )[condition] ?? "◌"
  );
}
function themeColors(
  condition?: string,
): readonly [string, string, ...string[]] {
  if (condition === "Clear") return ["#10234A", "#28528C", "#E09262"];
  if (["Rain", "Drizzle", "Thunderstorm"].includes(condition ?? ""))
    return ["#273542", "#475765", "#687480"];
  if (condition === "Snow") return ["#18304A", "#55728F", "#9B86C2"];
  if (condition === "Clouds") return ["#53616D", "#6C7A87", "#5A6876"];
  if (["Mist", "Fog", "Haze"].includes(condition ?? ""))
    return ["#485866", "#74818A", "#596873"];
  return ["#142637", "#385264", "#71818B"];
}
function dailyAdvice(weather: Weather) {
  if (weather.condition === "Rain" || weather.condition === "Drizzle")
    return "Keep an umbrella close. Showers may shape your plans.";
  if (weather.condition === "Thunderstorm")
    return "Stormy conditions ahead. Indoor plans are the safer choice.";
  if (weather.temperature >= 32)
    return "A hot day ahead. Stay hydrated and seek shade when you can.";
  if (weather.windSpeed >= 8)
    return "It is breezy outside. Secure loose items before heading out.";
  if (weather.clouds >= 70)
    return "A calm, cloudy day with softer light throughout the afternoon.";
  return "Comfortable conditions make today a great day to be outdoors.";
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safeArea: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 108,
  },
  welcome: {
    flex: 1,
    overflow: "hidden",
    paddingHorizontal: 28,
    paddingTop: 24,
    paddingBottom: 36,
  },
  welcomeGlow: {
    backgroundColor: "rgba(100,190,225,0.16)",
    borderRadius: 250,
    height: 500,
    position: "absolute",
    right: -180,
    top: 80,
    width: 500,
  },
  welcomeKicker: {
    color: "#D2C5F4",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2.6,
  },
  welcomeVisual: {
    alignItems: "center",
    alignSelf: "center",
    height: 400,
    justifyContent: "center",
    marginTop: 8,
    position: "relative",
    width: "112%",
  },
  heroHaloOuter: {
    backgroundColor: "rgba(73, 139, 173, 0.18)",
    borderColor: "rgba(173, 220, 239, 0.14)",
    borderRadius: 170,
    borderWidth: 1,
    height: 340,
    position: "absolute",
    width: 340,
  },
  heroHaloInner: {
    backgroundColor: "rgba(81, 206, 255,0.10)",
    borderRadius: 118,
    height: 236,
    position: "absolute",
    width: 236,
  },
  orbitDot: {
    backgroundColor: "#F3CD4E",
    borderColor: "rgba(255,255,255,0.45)",
    borderRadius: 8,
    borderWidth: 1,
    height: 12,
    position: "absolute",
    shadowColor: "#F3CD4E",
    shadowOpacity: 0.65,
    shadowRadius: 10,
    width: 12,
  },
  orbitDotOne: { left: 36, top: 92 },
  orbitDotTwo: { right: 43, top: 66, transform: [{ scale: 0.65 }] },
  orbitDotThree: { bottom: 72, right: 34, transform: [{ scale: 0.45 }] },
  welcomeImage: {
    height: 370,
    resizeMode: "contain",
    shadowColor: "#9370FF",
    shadowOffset: { height: 20, width: 0 },
    shadowOpacity: 0.36,
    shadowRadius: 28,
    width: 316,
  },
  welcomeCopy: { marginTop: "auto" },
  welcomeTitle: {
    color: "#FFFFFF",
    fontSize: 46,
    fontWeight: "800",
    letterSpacing: -1.5,
  },
  welcomeAccent: {
    color: "#F3CD4E",
    fontSize: 46,
    fontWeight: "400",
    letterSpacing: -1.5,
    marginTop: -6,
  },
  welcomeBody: {
    color: "#C8C3DD",
    fontSize: 15,
    lineHeight: 23,
    marginTop: 14,
    maxWidth: 330,
  },
  startButton: {
    alignItems: "center",
    backgroundColor: "#F3CD4E",
    borderRadius: 22,
    flexDirection: "row",
    height: 58,
    justifyContent: "center",
    marginTop: 28,
    shadowColor: "#F3CD4E",
    shadowOffset: { height: 10, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
  },
  startButtonText: { color: "#32245B", fontSize: 17, fontWeight: "800" },
  startArrow: { color: "#32245B", fontSize: 23, marginLeft: 12 },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  kicker: {
    color: "#F3CD4E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2.1,
  },
  brand: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginTop: 2,
  },
  headerDate: {
    color: "rgba(218,214,235,0.68)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 4,
  },
  searchBar: {
    alignItems: "center",
    backgroundColor: "rgba(10,16,46,0.58)",
    borderColor: "rgba(255,255,255,0.17)",
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: 20,
    paddingLeft: 15,
    paddingRight: 7,
  },
  searchIcon: { color: "#CFCBE7", fontSize: 25, marginRight: 8, marginTop: -3 },
  input: { color: "#FFFFFF", flex: 1, fontSize: 15, height: 52 },
  searchButton: {
    alignItems: "center",
    backgroundColor: "#F3CD4E",
    borderRadius: 13,
    height: 40,
    justifyContent: "center",
    width: 42,
  },
  searchButtonText: { color: "#272041", fontSize: 24, fontWeight: "700" },
  pressed: { opacity: 0.72, transform: [{ scale: 0.97 }] },
  stateCard: { alignItems: "center", justifyContent: "center", minHeight: 430 },
  stateText: { color: "#D2CFE5", fontSize: 14, marginTop: 14 },
  glassCard: {
    backgroundColor: "rgba(37,53,66,0.58)",
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: "#080B25",
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  errorCard: { alignItems: "center", marginTop: 28, padding: 34 },
  emptyCard: { alignItems: "center", padding: 28 },
  emptyTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  emptyText: {
    color: "#C9C4DD",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 7,
    textAlign: "center",
  },
  errorIcon: { color: "#F3CD4E", fontSize: 42 },
  errorTitle: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 12,
  },
  errorText: {
    color: "#D0CBE3",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    textAlign: "center",
  },
  retryButton: {
    backgroundColor: "#F3CD4E",
    borderRadius: 14,
    marginTop: 20,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  retryText: { color: "#2E2454", fontWeight: "800" },
  todayTopBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  todayTopLabel: {
    color: "rgba(255,255,255,0.78)",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.7,
  },
  todayCircleButton: {
    alignItems: "center",
    backgroundColor: "rgba(48,62,80,0.35)",
    borderColor: "rgba(255,255,255,0.28)",
    borderRadius: 19,
    borderWidth: 1,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  todayCircleIcon: { color: "#FFFFFF", fontSize: 20, fontWeight: "600" },
  appleWeatherHero: {
    alignItems: "center",
    minHeight: 405,
    paddingTop: 45,
  },
  appleLocation: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "700",
    letterSpacing: -1,
    textAlign: "center",
    textShadowColor: "rgba(10,25,36,0.42)",
    textShadowOffset: { height: 2, width: 0 },
    textShadowRadius: 10,
  },
  appleCountry: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 12,
    marginTop: 4,
  },
  appleTemperature: {
    color: "#FFFFFF",
    fontSize: 110,
    fontWeight: "200",
    letterSpacing: -4,
    lineHeight: 150,
    paddingHorizontal: 3,
    textShadowColor: "rgba(18,27,45,0.22)",
    textShadowOffset: { height: 3, width: 0 },
    textShadowRadius: 12,
  },
  appleTemperatureRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    height: 158,
    justifyContent: "center",
    marginTop: 5,
    overflow: "visible",
    paddingHorizontal: 12,
  },
  appleDegree: {
    color: "#FFFFFF",
    fontSize: 46,
    fontWeight: "300",
    lineHeight: 78,
    marginLeft: 4,
    marginTop: 3,
    paddingHorizontal: 2,
    textShadowColor: "rgba(18,27,45,0.22)",
    textShadowRadius: 10,
  },
  appleCondition: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 0,
    textTransform: "capitalize",
  },
  appleRange: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 7,
  },
  appleFeels: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 12,
    marginTop: 8,
  },
  appleUpdated: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 9,
    marginTop: 8,
  },
  appleForecastCard: {
    backgroundColor: "rgba(51,64,82,0.52)",
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 27,
    overflow: "hidden",
    paddingTop: 17,
  },
  appleForecastMessage: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 19,
    minHeight: 46,
    paddingHorizontal: 18,
  },
  appleCardDivider: {
    backgroundColor: "rgba(255,255,255,0.16)",
    height: 1,
    marginHorizontal: 16,
  },
  appleHourlyList: { paddingHorizontal: 9, paddingVertical: 16 },
  appleHourItem: { alignItems: "center", minWidth: 62 },
  appleHourTime: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
  appleHourSymbol: { fontSize: 25, marginTop: 12 },
  appleRainChance: {
    color: "#63D7FF",
    fontSize: 9,
    fontWeight: "800",
    height: 14,
    marginTop: 2,
  },
  appleHourTemp: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    marginTop: 10,
  },
  appleDailyCard: {
    backgroundColor: "rgba(51,64,82,0.52)",
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 27,
    marginTop: 14,
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  appleCardTitle: {
    color: "rgba(255,255,255,0.58)",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    marginBottom: 13,
  },
  appleDayRow: {
    alignItems: "center",
    borderBottomColor: "rgba(255,255,255,0.13)",
    borderBottomWidth: 1,
    flexDirection: "row",
    minHeight: 66,
  },
  appleDayName: { color: "#FFFFFF", fontSize: 15, fontWeight: "700", width: 55 },
  appleDayWeather: { alignItems: "center", width: 48 },
  appleDaySymbol: { fontSize: 22 },
  appleDayRain: { color: "#5CD4FF", fontSize: 8, fontWeight: "800" },
  appleDayMin: {
    color: "rgba(255,255,255,0.53)",
    fontSize: 15,
    marginLeft: 3,
    width: 34,
  },
  appleTempTrack: {
    backgroundColor: "rgba(24,37,52,0.28)",
    borderRadius: 3,
    flex: 1,
    height: 5,
    marginHorizontal: 8,
    overflow: "hidden",
  },
  appleTempFill: { borderRadius: 3, height: 5, width: "78%" },
  appleDayMax: { color: "#FFFFFF", fontSize: 15, textAlign: "right", width: 32 },
  hero: { marginTop: 24 },
  locationRow: {
    alignItems: "flex-start",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16,
  },
  city: { color: "#FFFFFF", fontSize: 27, fontWeight: "800" },
  country: { color: "#B8B3D2", fontSize: 13, marginTop: 4 },
  conditionPill: {
    backgroundColor: "rgba(133,88,200,0.38)",
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: "48%",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  conditionText: {
    color: "#F0EDFA",
    fontSize: 12,
    textAlign: "center",
    textTransform: "capitalize",
  },
  weatherStage: {
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 36,
    borderWidth: 1,
    minHeight: 448,
    overflow: "hidden",
    paddingBottom: 18,
    paddingTop: 18,
    shadowColor: "#0A0923",
    shadowOffset: { height: 18, width: 0 },
    shadowOpacity: 0.36,
    shadowRadius: 26,
  },
  stageGlow: {
    backgroundColor: "rgba(158,102,238,0.24)",
    borderRadius: 180,
    height: 300,
    left: 30,
    position: "absolute",
    top: -20,
    width: 300,
  },
  weatherAnimation: {
    alignSelf: "center",
    height: 230,
    position: "relative",
    width: 250,
  },
  sun: {
    alignItems: "center",
    backgroundColor: "rgba(243,205,78,0.14)",
    borderRadius: 68,
    height: 136,
    justifyContent: "center",
    left: 57,
    position: "absolute",
    top: 28,
    width: 136,
  },
  sunCore: {
    backgroundColor: "#F3CD4E",
    borderColor: "#FFE99A",
    borderRadius: 48,
    borderWidth: 4,
    height: 96,
    shadowColor: "#FFD85C",
    shadowOpacity: 0.65,
    shadowRadius: 24,
    width: 96,
  },
  cloud: { height: 120, left: 24, position: "absolute", top: 65, width: 205 },
  cloudBase: {
    borderRadius: 50,
    bottom: 10,
    height: 70,
    left: 5,
    position: "absolute",
    shadowColor: "#7665C2",
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.32,
    shadowRadius: 16,
    width: 195,
  },
  cloudPuffLarge: {
    borderRadius: 58,
    height: 112,
    left: 48,
    position: "absolute",
    top: 0,
    width: 112,
  },
  cloudPuffSmall: {
    borderRadius: 46,
    height: 88,
    position: "absolute",
    right: 22,
    top: 26,
    width: 88,
  },
  precipitation: {
    height: 60,
    left: 30,
    position: "absolute",
    top: 168,
    width: 190,
  },
  rainDrop: {
    backgroundColor: "#57D7FF",
    borderRadius: 8,
    height: 28,
    position: "absolute",
    top: 0,
    transform: [{ rotate: "18deg" }],
    width: 9,
  },
  snowflake: { color: "#E9F8FF", fontSize: 22, position: "absolute" },
  lightning: {
    color: "#F3CD4E",
    fontSize: 70,
    fontWeight: "800",
    left: 102,
    position: "absolute",
    top: 142,
  },
  mistGroup: { gap: 17, left: 38, position: "absolute", top: 74 },
  mistLine: {
    backgroundColor: "rgba(235,239,255,0.78)",
    borderRadius: 6,
    height: 11,
  },
  clearSparkle: {
    color: "#FFF0A0",
    fontSize: 28,
    position: "absolute",
    right: 33,
    top: 55,
  },
  temperatureRow: {
    alignItems: "flex-end",
    flexDirection: "row",
    justifyContent: "center",
    marginTop: -3,
  },
  temperature: {
    color: "#FFFFFF",
    fontSize: 78,
    fontWeight: "200",
    letterSpacing: -7,
    lineHeight: 88,
  },
  heroStatsRow: {
    alignItems: "center",
    backgroundColor: "rgba(5,11,35,0.28)",
    borderColor: "rgba(255,255,255,0.10)",
    borderRadius: 19,
    borderWidth: 1,
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 16,
    paddingVertical: 12,
  },
  heroStat: { alignItems: "center", flex: 1 },
  heroStatValue: { color: "#FFFFFF", fontSize: 13, fontWeight: "800" },
  heroStatLabel: { color: "#AAA6C1", fontSize: 9, marginTop: 4 },
  heroStatDivider: {
    backgroundColor: "rgba(255,255,255,0.12)",
    height: 27,
    width: 1,
  },
  temperatureMeta: { marginBottom: 8, marginLeft: 17 },
  conditionName: { color: "#F3CD4E", fontSize: 17, fontWeight: "800" },
  feelsLike: { color: "#E4E0F0", fontSize: 13, marginTop: 5 },
  highLow: { color: "#AAA5C5", fontSize: 11, marginTop: 5 },
  adviceCard: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: 24,
    padding: 18,
  },
  adviceMark: {
    alignItems: "center",
    backgroundColor: "rgba(243,205,78,0.14)",
    borderRadius: 19,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  adviceMarkText: { color: "#F3CD4E", fontSize: 19 },
  adviceCopy: { flex: 1, marginLeft: 13 },
  adviceKicker: {
    color: "#F3CD4E",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  adviceTitle: { color: "#F3F0FA", fontSize: 13, lineHeight: 19, marginTop: 4 },
  hourlyList: { gap: 10, paddingRight: 20 },
  hourCard: {
    alignItems: "center",
    backgroundColor: "rgba(34,29,85,0.58)",
    borderColor: "rgba(255,255,255,0.13)",
    borderRadius: 22,
    borderWidth: 1,
    minWidth: 74,
    paddingHorizontal: 11,
    paddingVertical: 14,
  },
  hourCardActive: {
    backgroundColor: "rgba(120,78,190,0.76)",
    borderColor: "rgba(243,205,78,0.48)",
  },
  hourTime: { color: "#D5D0E7", fontSize: 11, fontWeight: "700" },
  hourSymbol: { fontSize: 24, marginVertical: 10 },
  hourTemp: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  rainChance: { color: "#6EDBF6", fontSize: 10, marginTop: 6 },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 13,
    marginTop: 30,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metricCard: { padding: 16, width: "48%" },
  metricIcon: { fontSize: 22, height: 28 },
  metricLabel: { color: "#AAA5C5", fontSize: 11, marginTop: 7 },
  metricValue: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    marginTop: 5,
  },
  sunCard: {
    alignItems: "center",
    flexDirection: "row",
    marginTop: 12,
    padding: 18,
  },
  sunItem: { alignItems: "center", flex: 1, flexDirection: "row", gap: 12 },
  sunIcon: { color: "#F3CD4E", fontSize: 25 },
  sunTime: { color: "#FFFFFF", fontSize: 16, fontWeight: "700", marginTop: 3 },
  sunDivider: {
    backgroundColor: "rgba(255,255,255,0.16)",
    height: 42,
    marginHorizontal: 10,
    width: 1,
  },
  forecastSummary: {
    alignItems: "center",
    borderColor: "rgba(255,255,255,0.17)",
    borderRadius: 28,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 27,
    overflow: "hidden",
    padding: 20,
    shadowColor: "#090B27",
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
  },
  summaryEyebrow: {
    color: "#F3CD4E",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.3,
    marginBottom: 6,
  },
  summaryWeather: { alignItems: "center", flexDirection: "row", gap: 4 },
  summarySymbol: { fontSize: 30 },
  summaryTemp: { color: "#FFFFFF", fontSize: 46, fontWeight: "200" },
  forecastCard: { overflow: "hidden", paddingHorizontal: 18 },
  forecastRow: { alignItems: "center", flexDirection: "row", minHeight: 78 },
  forecastBorder: {
    borderBottomColor: "rgba(255,255,255,0.11)",
    borderBottomWidth: 1,
  },
  dayBlock: { flex: 1 },
  dayName: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  dayDescription: {
    color: "#AFA9CA",
    fontSize: 11,
    marginTop: 4,
    textTransform: "capitalize",
  },
  weatherSymbol: { fontSize: 27, marginHorizontal: 12 },
  rangeBlock: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    width: 64,
  },
  maxTemp: { color: "#FFFFFF", fontSize: 16, fontWeight: "700" },
  minTemp: { color: "#9D96BD", fontSize: 15 },
  insightCard: { marginTop: 12, padding: 20 },
  insightKicker: {
    color: "#F3CD4E",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  insightTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 8,
  },
  insightBody: { color: "#BDB7D2", fontSize: 13, lineHeight: 20, marginTop: 7 },
  citiesIntro: {
    color: "#BDB7D2",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 18,
    maxWidth: 330,
  },
  citySearchBar: {
    alignItems: "center",
    backgroundColor: "rgba(27,42,54,0.62)",
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: 22,
    paddingHorizontal: 8,
    paddingLeft: 15,
  },
  citySearchIcon: { color: "rgba(255,255,255,0.66)", fontSize: 23, marginRight: 9 },
  citySearchInput: { color: "#FFFFFF", flex: 1, fontSize: 14, height: 52 },
  cityAddButton: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 15,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 42,
  },
  cityAddButtonText: { color: "#FFFFFF", fontSize: 22, fontWeight: "500" },
  citySectionHeader: { alignItems: "center", flexDirection: "row", gap: 9 },
  cityCount: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 10,
    color: "rgba(255,255,255,0.75)",
    fontSize: 10,
    fontWeight: "800",
    marginTop: 18,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cityList: { gap: 13 },
  cityCard: {
    borderRadius: 27,
    overflow: "hidden",
    shadowColor: "#0B1821",
    shadowOffset: { height: 12, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  cityCardGradient: {
    borderColor: "rgba(255,255,255,0.20)",
    borderRadius: 27,
    borderWidth: 1,
    minHeight: 142,
    overflow: "hidden",
    padding: 17,
  },
  cityCardGlow: {
    backgroundColor: "rgba(141,211,239,0.12)",
    borderRadius: 90,
    height: 180,
    position: "absolute",
    right: -55,
    top: -85,
    width: 180,
  },
  cityCardHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cityLocationPill: {
    backgroundColor: "rgba(255,255,255,0.11)",
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  cityLocationPillText: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 7,
    fontWeight: "900",
    letterSpacing: 1.1,
  },
  cityMoreButton: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.10)",
    borderRadius: 14,
    height: 28,
    justifyContent: "center",
    width: 28,
  },
  cityMoreText: { color: "rgba(255,255,255,0.72)", fontSize: 19, fontWeight: "300" },
  cityCardMain: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  cityCardCopy: { flex: 1, paddingRight: 12 },
  cityCardName: { color: "#FFFFFF", fontSize: 24, fontWeight: "700", letterSpacing: -0.6 },
  cityCardMeta: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 10,
    marginTop: 6,
    textTransform: "capitalize",
  },
  cityCardWeather: { alignItems: "flex-end" },
  cityCardTemp: { color: "#FFFFFF", fontSize: 42, fontWeight: "300", letterSpacing: -2 },
  cityCardRange: { color: "rgba(255,255,255,0.65)", fontSize: 9, marginTop: 2 },
  cityCardArrow: { color: "rgba(255,255,255,0.78)", fontSize: 27, fontWeight: "300" },
  planForm: {
    borderColor: "rgba(255,255,255,0.18)",
    borderRadius: 28,
    borderWidth: 1,
    marginTop: 22,
    padding: 18,
    shadowColor: "#080A24",
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 22,
  },
  planFormHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  planFormKicker: {
    color: "#F3CD4E",
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  planFormTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    marginTop: 5,
  },
  planFormIcon: {
    alignItems: "center",
    backgroundColor: "rgba(243,205,78,0.14)",
    borderRadius: 17,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  planFormIconText: { color: "#F3CD4E", fontSize: 21, fontWeight: "700" },
  planInput: {
    backgroundColor: "rgba(8,13,42,0.42)",
    borderColor: "rgba(255,255,255,0.12)",
    borderRadius: 15,
    borderWidth: 1,
    color: "#FFFFFF",
    fontSize: 14,
    height: 50,
    marginTop: 10,
    paddingHorizontal: 14,
  },
  planNoteInput: { height: 92, paddingTop: 14 },
  planError: { color: "#FF9FAD", fontSize: 11, marginLeft: 4, marginTop: 9 },
  planFormActions: {
    flexDirection: "row",
    gap: 10,
    justifyContent: "flex-end",
    marginTop: 14,
  },
  planCancelButton: {
    alignItems: "center",
    borderColor: "rgba(255,255,255,0.17)",
    borderRadius: 14,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  planCancelText: { color: "#D7D2E5", fontSize: 12, fontWeight: "700" },
  planSaveButton: {
    alignItems: "center",
    backgroundColor: "#F3CD4E",
    borderRadius: 14,
    flexDirection: "row",
    height: 46,
    justifyContent: "center",
    paddingHorizontal: 19,
  },
  planSaveText: { color: "#2D2450", fontSize: 12, fontWeight: "900" },
  planSaveArrow: { color: "#2D2450", fontSize: 18, marginLeft: 9 },
  planSectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 9,
  },
  planCount: {
    backgroundColor: "rgba(243,205,78,0.16)",
    borderRadius: 10,
    color: "#F3CD4E",
    fontSize: 10,
    fontWeight: "900",
    marginTop: 18,
    overflow: "hidden",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  planList: { gap: 12 },
  planEmptyCard: { alignItems: "center", padding: 30 },
  planEmptyIcon: { color: "#F3CD4E", fontSize: 34, marginBottom: 10 },
  planCard: { padding: 17 },
  planCardTop: { alignItems: "center", flexDirection: "row" },
  planIndex: {
    alignItems: "center",
    backgroundColor: "rgba(92,220,242,0.10)",
    borderColor: "rgba(92,220,242,0.20)",
    borderRadius: 17,
    borderWidth: 1,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  planIndexText: {
    color: "#66D8EF",
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 1,
  },
  planCardCopy: { flex: 1, marginLeft: 13 },
  planCardTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  planCardCity: { color: "#C3BCD7", fontSize: 11, marginTop: 5 },
  planCardNote: {
    color: "#C8C2D9",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 14,
  },
  planCardFooter: {
    alignItems: "center",
    borderTopColor: "rgba(255,255,255,0.09)",
    borderTopWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
    paddingTop: 13,
  },
  planCreated: { color: "#8F89A9", fontSize: 9, fontWeight: "600" },
  planCardActions: { flexDirection: "row", gap: 8 },
  planEditButton: {
    backgroundColor: "rgba(243,205,78,0.12)",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  planEditText: { color: "#F3CD4E", fontSize: 10, fontWeight: "800" },
  planDeleteButton: {
    backgroundColor: "rgba(255,105,125,0.10)",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  planDeleteText: { color: "#FF9BAA", fontSize: 10, fontWeight: "800" },
  nav: {
    alignItems: "center",
    backgroundColor: "rgba(17,31,41,0.91)",
    borderColor: "rgba(255,255,255,0.22)",
    borderRadius: 28,
    borderWidth: 1,
    bottom: 12,
    flexDirection: "row",
    height: 70,
    justifyContent: "space-around",
    left: 14,
    paddingHorizontal: 6,
    paddingVertical: 6,
    position: "absolute",
    right: 14,
    shadowColor: "#07131B",
    shadowOffset: { height: 14, width: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
  },
  navItem: {
    alignItems: "center",
    borderColor: "transparent",
    borderRadius: 21,
    borderWidth: 1,
    flex: 1,
    justifyContent: "center",
    minHeight: 56,
    position: "relative",
  },
  navItemActive: {
    backgroundColor: "rgba(255,255,255,0.13)",
    borderColor: "rgba(255,255,255,0.16)",
  },
  navItemPressed: { opacity: 0.64, transform: [{ scale: 0.95 }] },
  navActiveMarker: {
    backgroundColor: "#7FE2F2",
    borderRadius: 2,
    height: 3,
    position: "absolute",
    top: 5,
    width: 16,
  },
  navIcon: { color: "rgba(219,231,237,0.52)", fontSize: 19 },
  navLabel: {
    color: "rgba(219,231,237,0.50)",
    fontSize: 9,
    fontWeight: "700",
    marginTop: 3,
  },
  navActive: { color: "#FFFFFF" },
  ambientOrbTop: {
    backgroundColor: "rgba(127,85,215,0.18)",
    borderRadius: 230,
    height: 460,
    position: "absolute",
    right: -235,
    top: 30,
    width: 460,
  },
  ambientSunOrb: {
    backgroundColor: "rgba(255,196,76,0.26)",
    shadowColor: "#FFD66B",
    shadowOpacity: 0.35,
    shadowRadius: 70,
  },
  ambientOrbBottom: {
    backgroundColor: "rgba(62,188,235,0.08)",
    borderRadius: 180,
    bottom: 80,
    height: 360,
    left: -230,
    position: "absolute",
    width: 360,
  },
  ambientLine: {
    backgroundColor: "rgba(255,255,255,0.025)",
    height: 1,
    position: "absolute",
    top: "42%",
    transform: [{ rotate: "-12deg" }],
    width: "130%",
  },
  backgroundCloudBand: {
    height: "100%",
    left: 0,
    position: "absolute",
    top: 0,
    width: "100%",
  },
  backgroundCloud: {
    backgroundColor: "rgba(225,231,240,0.14)",
    borderRadius: 90,
    height: 110,
    position: "absolute",
    shadowColor: "#AAB6E0",
    shadowOpacity: 0.16,
    shadowRadius: 42,
    width: 240,
  },
  backgroundWeatherFall: {
    height: 420,
    left: 0,
    position: "absolute",
    top: -160,
    width: "100%",
  },
  backgroundRain: {
    backgroundColor: "rgba(117,213,255,0.34)",
    borderRadius: 2,
    height: 54,
    position: "absolute",
    transform: [{ rotate: "12deg" }],
    width: 2,
  },
  backgroundSnow: {
    color: "rgba(244,250,255,0.66)",
    fontSize: 28,
    position: "absolute",
    textShadowColor: "rgba(255,255,255,0.35)",
    textShadowRadius: 8,
  },
});
