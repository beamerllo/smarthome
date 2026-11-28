import { api, escapeHtml, formatPrice } from "./api.js";
import { deviceCard, skeletonCards } from "./cards.js";

const featuredGrid = document.querySelector("#featured-grid");
const scenarioGrid = document.querySelector("#scenario-teasers");
const metaDeviceCount = document.querySelector("[data-stat-devices]");
const metaScenarioCount = document.querySelector("[data-stat-scenarios]");

async function loadFeatured() {
  if (!featuredGrid) return;

  featuredGrid.innerHTML = skeletonCards(6);

  try {
    const data = await api("/api/devices?featured=true");
    if (!data.items.length) {
      featuredGrid.innerHTML = `
        <div class="empty-state">
          <h2>Подборка пока пуста</h2>
          <p>Загляните в полный каталог — там уже есть устройства для любых сценариев.</p>
          <a class="btn" href="/catalog">Перейти в каталог</a>
        </div>`;
      return;
    }
    featuredGrid.innerHTML = data.items.map(deviceCard).join("");
  } catch (error) {
    featuredGrid.innerHTML = `
      <div class="state-box">
        <h2>Не удалось загрузить подборку</h2>
        <p>Сервер временно недоступен. Проверьте соединение и попробуйте ещё раз.</p>
        <button class="btn btn-ghost" type="button" id="retry-featured">Повторить</button>
      </div>`;
    document.querySelector("#retry-featured")?.addEventListener("click", loadFeatured);
  }
}

async function loadScenarioTeasers() {
  if (!scenarioGrid) return;

  try {
    const data = await api("/api/scenarios");
    scenarioGrid.innerHTML = data.items
      .map(
        (scenario) => `
          <a class="scenario-teaser" href="/scenarios?scenario=${encodeURIComponent(scenario.slug)}">
            <h3>${escapeHtml(scenario.title)}</h3>
            <p>${escapeHtml(scenario.description)}</p>
            <span class="teaser-foot">От ${formatPrice(scenario.total)} →</span>
            <img src="${escapeHtml(scenario.image)}" alt="${escapeHtml(scenario.title)}" width="400" height="300" loading="lazy">
          </a>`,
      )
      .join("");
    if (metaScenarioCount) metaScenarioCount.textContent = String(data.items.length);
  } catch (error) {
    scenarioGrid.innerHTML = `
      <div class="state-box">
        <h2>Сценарии не загрузились</h2>
        <p>Проверьте подключение к серверу и обновите страницу.</p>
      </div>`;
  }
}

async function loadStats() {
  if (!metaDeviceCount) return;
  try {
    const meta = await api("/api/meta");
    metaDeviceCount.textContent = String(meta.total);
  } catch {
    // Число в карточке остаётся резервным, страница продолжает работать.
  }
}

loadFeatured();
loadScenarioTeasers();
loadStats();
