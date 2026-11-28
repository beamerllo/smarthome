import { api, escapeHtml, plural } from "./api.js";
import { deviceCard, skeletonCards } from "./cards.js";

const filterForm = document.querySelector("#filter-form");
const categoryBox = document.querySelector("#category-filters");
const protocolBox = document.querySelector("#protocol-filters");
const minPriceInput = document.querySelector("#min-price");
const maxPriceInput = document.querySelector("#max-price");
const minPriceError = document.querySelector("#min-price-error");
const maxPriceError = document.querySelector("#max-price-error");
const priceHint = document.querySelector("#price-hint");
const sortSelect = document.querySelector("#sort-select");
const searchInput = document.querySelector("#catalog-search");
const grid = document.querySelector("#catalog-grid");
const resultsCount = document.querySelector("#results-count");
const resetButton = document.querySelector("#reset-filters");

let requestSerial = 0;
let searchTimer = null;

function checkboxRow(name, value, count) {
  return `
    <label class="check-row">
      <input type="checkbox" name="${name}" value="${escapeHtml(value)}">
      <span>${escapeHtml(value)}</span>
      <span class="count">${count}</span>
    </label>`;
}

function setInitialCategoryFromUrl() {
  const category = new URLSearchParams(window.location.search).get("category");
  if (!category) return;
  const input = filterForm.querySelector(
    `input[name="category"][value="${CSS.escape(category)}"]`,
  );
  if (input) input.checked = true;
}

async function loadMeta() {
  try {
    const meta = await api("/api/meta");
    categoryBox.innerHTML = meta.categories
      .map((item) => checkboxRow("category", item.name, item.count))
      .join("");
    protocolBox.innerHTML = meta.protocols
      .map((item) => checkboxRow("protocol", item.name, item.count))
      .join("");
    minPriceInput.placeholder = `от ${meta.price_min}`;
    maxPriceInput.placeholder = `до ${meta.price_max}`;
    priceHint.textContent = `В каталоге ${meta.total} ${plural(meta.total, "устройство", "устройства", "устройств")} по цене от ${meta.price_min} до ${meta.price_max} ₽.`;
    setInitialCategoryFromUrl();
  } catch {
    categoryBox.innerHTML = `<p class="field-hint">Фильтры по категориям недоступны: сервер не ответил.</p>`;
    protocolBox.innerHTML = `<p class="field-hint">Фильтры по протоколам недоступны.</p>`;
  }
}

function checkedValues(name) {
  return Array.from(
    filterForm.querySelectorAll(`input[name="${name}"]:checked`),
  ).map((input) => input.value);
}

function setError(input, errorElement, message) {
  input.setAttribute("aria-invalid", message ? "true" : "false");
  errorElement.textContent = message;
}

function parsePrice(input) {
  const raw = input.value.trim();
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return Number.NaN;
  return Number(raw);
}

function validatePrices() {
  const min = parsePrice(minPriceInput);
  const max = parsePrice(maxPriceInput);
  let valid = true;

  if (Number.isNaN(min)) {
    setError(minPriceInput, minPriceError, "Введите целое число рублей");
    valid = false;
  } else {
    setError(minPriceInput, minPriceError, "");
  }

  if (Number.isNaN(max)) {
    setError(maxPriceInput, maxPriceError, "Введите целое число рублей");
    valid = false;
  } else if (min !== null && max !== null && min > max) {
    setError(maxPriceInput, maxPriceError, "Максимум не может быть меньше минимума");
    valid = false;
  } else {
    setError(maxPriceInput, maxPriceError, "");
  }

  return valid;
}

function buildQuery() {
  const params = new URLSearchParams();
  checkedValues("category").forEach((value) => params.append("category", value));
  checkedValues("protocol").forEach((value) => params.append("protocol", value));

  const min = parsePrice(minPriceInput);
  const max = parsePrice(maxPriceInput);
  if (min !== null) params.set("min_price", String(min));
  if (max !== null) params.set("max_price", String(max));

  if (sortSelect && sortSelect.value) params.set("sort", sortSelect.value);
  const search = searchInput ? searchInput.value.trim() : "";
  if (search) params.set("search", search);
  return params;
}

async function loadDevices() {
  if (!validatePrices()) return;

  const serial = ++requestSerial;
  grid.setAttribute("aria-busy", "true");
  grid.innerHTML = skeletonCards(6);
  resultsCount.textContent = "Загружаем каталог…";

  try {
    const data = await api(`/api/devices?${buildQuery().toString()}`);
    if (serial !== requestSerial) return;

    if (data.items.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h2>Ничего не нашлось</h2>
          <p>Попробуйте убрать часть фильтров или расширить диапазон цены.</p>
          <button class="btn btn-ghost" type="button" data-reset-filters>Сбросить фильтры</button>
        </div>`;
      resultsCount.textContent = "Найдено 0 товаров";
      grid.querySelector("[data-reset-filters]")?.addEventListener("click", resetFilters);
      return;
    }

    grid.innerHTML = data.items.map(deviceCard).join("");
    resultsCount.innerHTML = `Найдено <strong>${data.items.length}</strong> ${plural(data.items.length, "товар", "товара", "товаров")}`;
  } catch (error) {
    if (serial !== requestSerial) return;
    grid.innerHTML = `
      <div class="state-box">
        <h2>Каталог не загрузился</h2>
        <p>Не удалось связаться с сервером. Проверьте соединение и повторите запрос.</p>
        <button class="btn btn-ghost" type="button" data-retry-catalog>Повторить</button>
      </div>`;
    resultsCount.textContent = "Ошибка загрузки";
    grid.querySelector("[data-retry-catalog]")?.addEventListener("click", loadDevices);
  } finally {
    if (serial === requestSerial) grid.setAttribute("aria-busy", "false");
  }
}

function resetFilters() {
  filterForm.reset();
  if (searchInput) searchInput.value = "";
  setError(minPriceInput, minPriceError, "");
  setError(maxPriceInput, maxPriceError, "");
  loadDevices();
}

function debounceLoad() {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(loadDevices, 350);
}

filterForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  loadDevices();
});

filterForm?.addEventListener("change", (event) => {
  const target = event.target;
  if (target.matches('input[name="category"], input[name="protocol"]')) {
    loadDevices();
  }
});

[minPriceInput, maxPriceInput].forEach((input) => {
  input?.addEventListener("input", debounceLoad);
  input?.addEventListener("blur", validatePrices);
});

sortSelect?.addEventListener("change", loadDevices);
searchInput?.addEventListener("input", debounceLoad);
searchInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    loadDevices();
  }
});
resetButton?.addEventListener("click", resetFilters);

async function init() {
  await loadMeta();
  loadDevices();
}

init();
