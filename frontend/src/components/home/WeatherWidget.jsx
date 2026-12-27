import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudRain,
  CloudSun,
  Sun,
  Wind,
  MapPin,
  Search,
  Umbrella,
  Sparkles,
  Loader2,
  Droplets
} from 'lucide-react';

const DEFAULT_LOC = {
  name: 'Accra, Ghana',
  lat: 5.6037,
  lon: -0.187
};

const STORAGE_KEY = 'rohi_weather_location';

function describeWeather(code) {
  if (code === 0) return { label: 'Clear skies', icon: Sun, tone: 'text-amber-500' };
  if (code >= 1 && code <= 3) return { label: 'Partly cloudy', icon: CloudSun, tone: 'text-amber-400' };
  if (code >= 45 && code <= 48) return { label: 'Misty / Foggy', icon: Cloud, tone: 'text-slate-400' };
  if (code >= 51 && code <= 67) return { label: 'Light rain / Drizzle', icon: CloudRain, tone: 'text-sky-500' };
  if (code >= 80 && code <= 82) return { label: 'Passing showers', icon: CloudRain, tone: 'text-sky-500' };
  if (code >= 95) return { label: 'Thunderstorm', icon: CloudRain, tone: 'text-indigo-500' };
  return { label: 'Calm weather', icon: CloudSun, tone: 'text-primary' };
}

function getWeatherTip({ temp, rainChance, wind, code }) {
  if (code >= 51 || rainChance >= 50) {
    return 'Bring an umbrella for church or errands today, and leave a few extra minutes for travel.';
  }
  if (temp >= 31) {
    return 'Warm day ahead — drink plenty of water, wear light clothing, and seek shade around midday.';
  }
  if (temp <= 18) {
    return 'Cool breeze today — pack a light jacket for morning or evening worship services.';
  }
  if (wind >= 25) {
    return 'Breezy conditions outside — secure light items and enjoy the fresh air.';
  }
  return 'Great weather to step outside for a prayer walk, fellowship, or arriving early to church.';
}

export default function WeatherWidget() {
  const [loc, setLoc] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) return saved;
    } catch {
      // ignore
    }
    return DEFAULT_LOC;
  });
  const [weather, setWeather] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [searchError, setSearchError] = useState('');

  const fetchWeather = useCallback(async (target) => {
    setLoading(true);
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${target.lat}&longitude=${target.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=precipitation_probability_max&timezone=auto`;
      const res = await fetch(url, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!res.ok) throw new Error('Weather unavailable');
      const data = await res.json();
      setWeather({
        temp: Math.round(data.current?.temperature_2m ?? 0),
        humidity: Math.round(data.current?.relative_humidity_2m ?? 0),
        wind: Math.round(data.current?.wind_speed_10m ?? 0),
        code: Number(data.current?.weather_code ?? 0),
        rainChance: Math.round(data.daily?.precipitation_probability_max?.[0] ?? 0)
      });
    } catch {
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(loc);
  }, [fetchWeather, loc]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Location is not supported by your browser.');
      return;
    }
    setSearchError('');
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lon = Number(pos.coords.longitude.toFixed(4));
        let name = 'Your Location';
        try {
          const rev = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
          );
          if (rev.ok) {
            const d = await rev.json();
            const city = d.city || d.locality || d.principalSubdivision;
            if (city) name = d.countryName ? `${city}, ${d.countryName}` : city;
          }
        } catch {
          // keep fallback name
        }
        const next = { name, lat, lon };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setLoc(next);
        setShowSearch(false);
      },
      () => {
        setLoading(false);
        setSearchError('Location permission denied. Search your city instead.');
      },
      { timeout: 8000 }
    );
  };

  const handleCitySearch = async (e) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    setSearchError('');
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityQuery.trim())}&count=1&language=en&format=json`
      );
      const data = await res.json();
      const first = data?.results?.[0];
      if (!first) {
        setSearchError('City not found. Try another name.');
        return;
      }
      const next = {
        name: [first.name, first.country].filter(Boolean).join(', '),
        lat: first.latitude,
        lon: first.longitude
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setLoc(next);
      setCityQuery('');
      setShowSearch(false);
    } catch {
      setSearchError('Could not search city right now.');
    }
  };

  const meta = weather ? describeWeather(weather.code) : describeWeather(0);
  const Icon = meta.icon;

  return (
    <section className="card p-4 sm:p-5" aria-label="Local weather and tips">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 dark:bg-slate-800 ${meta.tone}`}>
            {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : <Icon className="h-6 w-6" aria-hidden="true" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-lg font-extrabold text-ink dark:text-white">
                {weather ? `${weather.temp}°C` : '--°C'}
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {weather ? meta.label : loading ? 'Checking weather...' : 'Weather unavailable'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowSearch((s) => !s)}
              className="mt-0.5 inline-flex max-w-full flex-wrap items-center gap-1 text-left text-xs font-medium text-primary hover:underline"
            >
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="break-words">{loc.name}</span>
              <span className="text-slate-400">· Change</span>
            </button>
          </div>
        </div>

        {weather && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <Umbrella className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
              {weather.rainChance}% rain
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <Droplets className="h-3.5 w-3.5 text-teal-500" aria-hidden="true" />
              {weather.humidity}%
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
              <Wind className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              {weather.wind} km/h
            </span>
          </div>
        )}
      </div>

      {weather && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-primary/5 px-3 py-2 text-xs text-slate-700 dark:bg-primary/10 dark:text-slate-200">
          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>{getWeatherTip(weather)}</span>
        </p>
      )}

      {showSearch && (
        <div className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-darkborder">
          <form onSubmit={handleCitySearch} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Search city (e.g. Kumasi, Lagos, London)"
              className="input flex-1 py-2"
            />
            <button type="submit" className="btn-primary py-2 text-xs shrink-0">
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              Search
            </button>
            <button type="button" onClick={handleUseMyLocation} className="btn-secondary py-2 text-xs shrink-0">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Use GPS
            </button>
          </form>
          {searchError && <p className="text-xs font-medium text-rose-600">{searchError}</p>}
        </div>
      )}
    </section>
  );
}
