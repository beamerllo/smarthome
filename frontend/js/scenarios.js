import { api, ApiError, escapeHtml, formatPrice, plural } from "./api.js";
import { refreshHeader, showToast } from "./common.js";

const tabsBox = document.querySelector("#scenario-tabs");
const panelBox = document.querySelector("#scenario-panel");
const weatherBody = document.querySelector("#weather-body");
const citySelect = document.querySelector("#weather-city");

const CITIES = {
  moscow: { name: "Москва", lat: 55.7558, lon: 37.6173 },
  spb: { name: "Санкт-Петербург", lat: 59.9343, lon: 30.3351 },
  kazan: { name: "Казань", lat: 55.7963, lon: 49.1088 },
  ekb: { name: "Екатеринбург", lat: 56.8389, lon: 60.6057 },
  novosibirsk: { name: "Новосибирск", lat: 55.0084, lon: 82.9357 },
  sochi: { name: "Сочи", lat: 43.5855, lon: 39.7231 },
};

let scenarios = [];
let activeScenario = null;
let selectedIds = new Set();
let weatherController = null;

function scenarioFromUrl() {
  const slug = new URLSearchParams(window.location.search).get("scenario");
  return scenarios.find((item) => item.slug === slug) || scenarios[0];
}

function renderTabs() {
  const buttons = scenarios.map((scenario) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "scenario-tab";
    button.dataset.scenario = scenario.slug;
    button.setAttribute("aria-pressed", String(scenario.slug === activeScenario.slug));
    button.textContent = scenario.title;
    button.addEventListener("click", () => selectScenario(scenario));
    return button;
  });
  tabsBox.replaceChildren(...buttons);
}

function renderPanel() {
  const scenario = activeScenario;
  selectedIds = new Set(scenario.devices.map((device) => device.id));

  panelBox.innerHTML = `
    <article class="scenario-panel" aria-labelledby="scenario-title">
      <div class="scenario-panel-head">
        <div>
          <span class="scenario-goal">${escapeHtml(scenario.goal)}</span>
          <h2 id="scenario-title">${escapeHtml(scenario.title)}</h2>
        </div>
        <div class="scenario-total">
          <span>Стоимость набора</span>
          <strong id="scenario-total">${formatPrice(scenario.total)}</strong>
        </div>
      </div>
      <p>${escapeHtml(scenario.description)}</p>

      <ul class="scenario-devices">
        ${scenario.devices
          .map(
            (device) => `
              <li class="scenario-device">
                <input type="checkbox" data-device-id="${device.id}" id="scenario-device-${device.id}"
                  checked aria-label="Включить в набор: ${escapeHtml(device.name)}">
                <img src="${escapeHtml(device.image)}" alt="${escapeHtml(device.name)}" width="124" height="96" loading="lazy">
                <div>
                  <a class="scenario-device-name" href="/device?id=${device.id}">${escapeHtml(device.name)}</a>
                  <span class="scenario-device-meta">${escapeHtml(device.brand)} · ${escapeHtml(device.protocol)}</span>
                </div>
                <span class="scenario-device-price">${formatPrice(device.price)}</span>
              </li>`,
          )
          .join("")}
      </ul>

      <div class="scenario-actions">
        <span class="muted" id="scenario-selection">${selectionText()}</span>
        <button class="btn" type="button" id="add-scenario">Добавить набор в корзину</button>
      </div>
      <div id="scenario-alert" class="form-alert" role="alert"></div>
    </article>`;

  panelBox.querySelectorAll("[data-device-id]").forEach((checkbox) => {
    checkbox.addEventListener("change", () => {
      const id = Number(checkbox.dataset.deviceId);
      if (checkbox.checked) selectedIds.add(id);
      else selectedIds.delete(id);
      updateSelection();
    });
  });

  document.querySelector("#add-scenario")?.addEventListener("click", addScenarioToCart);
}

function selectedDevices() {
  return activeScenario.devices.filter((device) => selectedIds.has(device.id));
}

function selectionText() {
  const count = selectedIds.size;
  const total = selectedDevices().reduce((sum, device) => sum + device.price, 0);
  return `${count} ${plural(count, "устройство", "устройства", "устройств")} · ${formatPrice(total)}`;
}

function updateSelection() {
  const totalBlock = document.querySelector("#scenario-total");
  const selection = document.querySelector("#scenario-selection");
  const addButton = document.querySelector("#add-scenario");
  if (totalBlock) {
    totalBlock.textContent = formatPrice(
      selectedDevices().reduce((sum, device) => sum + device.price, 0),
    );
  }
  if (selection) selection.textContent = selectionText();
  if (addButton) addButton.disabled = selectedIds.size === 0;
}

function selectScenario(scenario) {
  activeScenario = scenario;
  renderTabs();
  renderPanel();
  const url = new URL(window.location.href);
  url.searchParams.set("scenario", scenario.slug);
  window.history.replaceState({}, "", url);
}

async function addScenarioToCart() {
  const alertBox = document.querySelector("#scenario-alert");
  const button = document.querySelector("#add-scenario");
  const devices = selectedDevices();
  if (!devices.length) return;

  alertBox.className = "form-alert";
  alertBox.textContent = "";
  button.disabled = true;
  button.textContent = "Добавляем…";

  try {
    await api("/api/cart/batch", {
      method: "POST",
      body: { items: devices.map((device) => ({ device_id: device.id, quantity: 1 })) },
    });
    showToast(`Набор «${activeScenario.title}» добавлен в корзину`);
    refreshHeader();
    alertBox.className = "form-alert is-success is-visible";
    alertBox.innerHTML = `Добавлено устройств: ${devices.length}. <a href="/cart">Перейти в корзину →</a>`;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      alertBox.className = "form-alert is-error is-visible";
      alertBox.innerHTML = `Чтобы сохранить набор в корзине, войдите в аккаунт. <a href="/login?next=%2Fscenarios">Войти →</a>`;
    } else {
      alertBox.className = "form-alert is-error is-visible";
      alertBox.textContent = error.message || "Не удалось добавить набор. Попробуйте ещё раз.";
    }
  } finally {
    button.textContent = "Добавить набор в корзину";
    button.disabled = selectedIds.size === 0;
  }
}

function weatherDescription(code) {
  if (code === 0) return "Ясно";
  if (code <= 3) return "Переменная облачность";
  if (code === 45 || code === 48) return "Туман";
  if (code >= 51 && code <= 57) return "Морось";
  if (code >= 61 && code <= 67) return "Дождь";
  if (code >= 71 && code <= 77) return "Снег";
  if (code >= 80 && code <= 82) return "Ливень";
  if (code >= 85 && code <= 86) return "Снегопад";
  if (code >= 95) return "Гроза";
  return "Облачно";
}

function recommendScenario(weather) {
  const temp = weather.temperature_2m;
  const code = weather.weather_code;
  const precipitation = weather.precipitation;

  if (temp <= 0 || (code >= 71 && code <= 86)) {
    return {
      slug: "climate",
      text: "На улице холодно. Сценарий «Комфортный климат» включит обогрев по датчику температуры — без прогрева пустых комнат.",
    };
  }
  if (temp >= 25) {
    return {
      slug: "climate",
      text: "На улице жарко. Сценарий «Комфортный климат» поможет проветривать по расписанию и следить за чистотой воздуха.",
    };
  }
  if (precipitation > 0 || (code >= 51 && code <= 99)) {
    return {
      slug: "security",
      text: "Ожидаются осадки. Сценарий «Безопасный дом» напомнит о закрытых окнах и включит камеру при движении.",
    };
  }
  return {
    slug: "energy",
    text: "Погода спокойная — хороший день, чтобы проверить расход энергии и отключить технику в простое.",
  };
}

async function loadWeather() {
  const city = CITIES[citySelect.value];
  if (!city) return;

  // Отменяем предыдущий запрос, если пользователь уже выбрал другой город.
  weatherController?.abort();
  weatherBody.innerHTML = `
    <div class="loading-block" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>Запрашиваем погоду для города ${escapeHtml(city.name)}…</span>
    </div>`;

  const controller = new AbortController();
  weatherController = controller;
  const timeout = window.setTimeout(() => controller.abort(), 12000);

  try {
    const params = new URLSearchParams({
      latitude: String(city.lat),
      longitude: String(city.lon),
      current:
        "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
      wind_speed_unit: "ms",
      timezone: "auto",
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data.current) throw new Error("Пустой ответ");
    if (controller !== weatherController) return;

    renderWeather(city, data.current);
  } catch (error) {
    if (controller !== weatherController) return;
    weatherBody.innerHTML = `
      <p class="weather-status" role="status">Не удалось получить данные о погоде. Проверьте подключение к интернету — каталог и сценарии продолжают работать.</p>
      <button class="btn btn-ghost btn-small" type="button" id="retry-weather">Повторить запрос</button>`;
    document.querySelector("#retry-weather")?.addEventListener("click", loadWeather);
  } finally {
    window.clearTimeout(timeout);
  }
}

function renderWeather(city, weather) {
  const recommendation = recommendScenario(weather);
  const scenario = scenarios.find((item) => item.slug === recommendation.slug);
  const temperature = Math.round(weather.temperature_2m);
  const tempLabel = `${temperature > 0 ? "+" : ""}${temperature}°`;

  weatherBody.innerHTML = `
    <div class="weather-now">
      <span class="weather-temp">${tempLabel}</span>
      <span class="weather-desc">${escapeHtml(weatherDescription(weather.weather_code))}<br>${escapeHtml(city.name)}, сейчас</span>
    </div>
    <div class="weather-stats">
      <div class="weather-stat"><span>Влажность</span><strong>${weather.relative_humidity_2m}%</strong></div>
      <div class="weather-stat"><span>Ветер</span><strong>${weather.wind_speed_10m} м/с</strong></div>
      <div class="weather-stat"><span>Осадки</span><strong>${weather.precipitation} мм</strong></div>
    </div>
    <p class="weather-advice">
      ${escapeHtml(recommendation.text)}
      ${scenario ? `<br><button class="btn btn-accent" type="button" data-open-scenario="${escapeHtml(scenario.slug)}">Открыть сценарий</button>` : ""}
    </p>`;

  weatherBody.querySelector("[data-open-scenario]")?.addEventListener("click", (event) => {
    const target = scenarios.find((item) => item.slug === event.currentTarget.dataset.openScenario);
    if (!target) return;
    selectScenario(target);
    document.querySelector("#scenario-title")?.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

async function init() {
  try {
    const data = await api("/api/scenarios");
    scenarios = data.items;
    if (!scenarios.length) {
      panelBox.innerHTML = `<div class="state-box"><h2>Сценарии не настроены</h2><p>Добавьте их на сервере и обновите страницу.</p></div>`;
      return;
    }
    activeScenario = scenarioFromUrl();
    renderTabs();
    renderPanel();
  } catch {
    panelBox.innerHTML = `
      <div class="state-box">
        <h2>Не удалось загрузить сценарии</h2>
        <p>Сервер не ответил. Проверьте соединение и обновите страницу.</p>
      </div>`;
  } finally {
    loadWeather();
  }
}

citySelect?.addEventListener("change", loadWeather);
init();
