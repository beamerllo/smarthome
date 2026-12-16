"""Погода через наш сервер: запрос к Open-Meteo и короткий кэш."""
import json
import time
import urllib.parse
import urllib.request

CITIES = {
    "moscow": (55.7558, 37.6173),
    "spb": (59.9343, 30.3351),
    "kazan": (55.7963, 49.1088),
    "ekb": (56.8389, 60.6057),
    "novosibirsk": (55.0084, 82.9357),
    "sochi": (43.5855, 39.7231),
}
CACHE_SECONDS = 600
_cache: dict[str, tuple[float, dict]] = {}


def get_weather(city: str) -> dict:
    cached = _cache.get(city)
    if cached and time.monotonic() - cached[0] < CACHE_SECONDS:
        return cached[1]

    latitude, longitude = CITIES[city]
    params = urllib.parse.urlencode({
        "latitude": latitude,
        "longitude": longitude,
        "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
        "wind_speed_unit": "ms",
        "timezone": "auto",
    })
    url = f"https://api.open-meteo.com/v1/forecast?{params}"
    with urllib.request.urlopen(url, timeout=8) as response:
        current = json.load(response)["current"]
    _cache[city] = (time.monotonic(), current)
    return current
