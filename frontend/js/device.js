import { api, ApiError, escapeHtml, formatPrice, plural } from "./api.js";
import { deviceCard } from "./cards.js";
import { refreshHeader, showToast } from "./common.js";

const root = document.querySelector("#device-root");
const relatedSection = document.querySelector("#related-section");
const relatedGrid = document.querySelector("#related-grid");
const deviceId = Number(new URLSearchParams(window.location.search).get("id"));

const COMPATIBILITY = {
  Zigbee: "Нужен Zigbee-хаб: подойдут Aqara Hub M2 или умная колонка со встроенным модулем Zigbee.",
  "Wi-Fi": "Работает напрямую через Wi-Fi 2,4 ГГц, отдельный хаб не требуется.",
  Matter: "Поддерживает Matter. Достаточно приложения экосистемы или совместимого хаба.",
  Bluetooth: "Управление по Bluetooth в радиусе около 10 метров; для удалённого доступа нужен шлюз.",
};

function renderNotFound() {
  root.innerHTML = `
    <div class="state-box">
      <h1>Устройство не найдено</h1>
      <p>Возможно, ссылка устарела или товар больше не продаётся. В каталоге есть другие устройства.</p>
      <a class="btn" href="/catalog">Вернуться в каталог</a>
    </div>`;
  if (relatedSection) relatedSection.hidden = true;
}

function specRow(label, value) {
  return `<dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd>`;
}

function renderDevice(device) {
  const badge = device.badge
    ? `<span class="badge">${escapeHtml(device.badge)}</span>`
    : "";
  const inStock = device.stock > 0;
  const maxQuantity = Math.max(1, Math.min(10, device.stock));
  const features = device.features
    .map((feature) => `<li>${escapeHtml(feature)}</li>`)
    .join("");

  root.innerHTML = `
    <nav aria-label="Хлебные крошки">
      <ol class="breadcrumbs">
        <li><a href="/">Главная</a></li>
        <li><a href="/catalog">Каталог</a></li>
        <li><a href="/catalog?category=${encodeURIComponent(device.category)}">${escapeHtml(device.category)}</a></li>
        <li aria-current="page">${escapeHtml(device.name)}</li>
      </ol>
    </nav>

    <article class="device-layout">
      <figure class="device-visual">
        <img src="${escapeHtml(device.image)}" alt="${escapeHtml(device.name)} — ${escapeHtml(device.category.toLowerCase())}" width="800" height="600">
      </figure>

      <div class="device-info">
        ${badge}
        <p class="eyebrow">${escapeHtml(device.brand)} · ${escapeHtml(device.protocol)}</p>
        <h1>${escapeHtml(device.name)}</h1>
        <div class="rating-row">
          <span class="rating-value">${device.rating.toFixed(1)}</span>
          <span>${device.reviews} ${plural(device.reviews, "отзыв", "отзыва", "отзывов")}</span>
          <span>·</span>
          <span>${escapeHtml(device.category)}</span>
        </div>
        <p class="device-desc">${escapeHtml(device.description)}</p>

        <div class="device-price-row">
          <span class="price-large">${formatPrice(device.price)}</span>
          <span class="stock ${inStock ? "" : "is-empty"}">
            ${inStock ? `В наличии: ${device.stock} шт.` : "Нет в наличии"}
          </span>
        </div>

        <div class="purchase-row">
          <div class="stepper" aria-label="Количество">
            <button type="button" data-qty-minus aria-label="Уменьшить количество">−</button>
            <input id="quantity" type="number" inputmode="numeric" min="1" max="${maxQuantity}" value="1" aria-label="Количество устройств">
            <button type="button" data-qty-plus aria-label="Увеличить количество">+</button>
          </div>
          <button class="btn" type="button" id="add-to-cart" ${inStock ? "" : "disabled"}>
            Добавить в корзину
          </button>
        </div>
        <p class="purchase-note" id="purchase-note">Доставка по России — бесплатно. Сборку сценария можно проверить в разделе «Сценарии».</p>
        <div id="device-alert" class="form-alert" role="alert"></div>

        <ul class="feature-list">${features}</ul>

        <div class="accordion">
          <details open>
            <summary>Характеристики</summary>
            <div class="accordion-content">
              <dl class="spec-list">
                ${specRow("Бренд", device.brand)}
                ${specRow("Категория", device.category)}
                ${specRow("Протокол связи", device.protocol)}
                ${specRow("Потребление", `${device.power_w} Вт`)}
                ${specRow("Артикул", `DR-${String(device.id).padStart(4, "0")}`)}
              </dl>
            </div>
          </details>
          <details>
            <summary>Совместимость</summary>
            <div class="accordion-content">
              <p>${escapeHtml(COMPATIBILITY[device.protocol] || "Уточните совместимость у менеджера.")}</p>
            </div>
          </details>
          <details>
            <summary>Доставка и оплата</summary>
            <div class="accordion-content">
              <p>Доставляем по России курьерской службой за 2–5 рабочих дней. Оплата картой на сайте или при получении. Возврат в течение 14 дней, если устройство не использовалось.</p>
            </div>
          </details>
        </div>
      </div>
    </article>`;

  bindPurchase(device, maxQuantity);
}

function bindPurchase(device, maxQuantity) {
  const quantityInput = document.querySelector("#quantity");
  const addButton = document.querySelector("#add-to-cart");
  const alertBox = document.querySelector("#device-alert");
  const note = document.querySelector("#purchase-note");

  const clampQuantity = () => {
    const value = Number.parseInt(quantityInput.value, 10);
    const safe = Number.isNaN(value) ? 1 : Math.min(Math.max(value, 1), maxQuantity);
    quantityInput.value = String(safe);
    return safe;
  };

  document.querySelector("[data-qty-minus]")?.addEventListener("click", () => {
    quantityInput.value = String(Math.max(1, clampQuantity() - 1));
  });
  document.querySelector("[data-qty-plus]")?.addEventListener("click", () => {
    quantityInput.value = String(Math.min(maxQuantity, clampQuantity() + 1));
  });
  quantityInput?.addEventListener("change", clampQuantity);

  addButton?.addEventListener("click", async () => {
    alertBox.className = "form-alert";
    alertBox.textContent = "";
    const quantity = clampQuantity();
    addButton.disabled = true;
    addButton.textContent = "Добавляем…";

    try {
      await api("/api/cart", {
        method: "POST",
        body: { device_id: device.id, quantity },
      });
      showToast(`«${device.name}» добавлен в корзину`);
      refreshHeader();
      note.innerHTML = `Товар в корзине. <a href="/cart">Перейти к оформлению →</a>`;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        alertBox.className = "form-alert is-error is-visible";
        alertBox.innerHTML = `Чтобы добавить устройство в корзину, войдите в аккаунт. <a href="/login?next=${next}">Войти →</a>`;
        showToast("Нужно войти в аккаунт", "error");
      } else {
        alertBox.className = "form-alert is-error is-visible";
        alertBox.textContent = error.message || "Не удалось добавить товар. Попробуйте ещё раз.";
      }
    } finally {
      addButton.disabled = false;
      addButton.textContent = "Добавить в корзину";
    }
  });
}

async function loadRelated(device) {
  if (!relatedSection || !relatedGrid) return;
  try {
    const query = new URLSearchParams({ category: device.category, limit: "4" });
    const same = await api(`/api/devices?${query}`);
    let items = same.items.filter((item) => item.id !== device.id);

    // Если в категории мало товаров, добираем популярными из каталога.
    if (items.length < 3) {
      const popular = await api("/api/devices?limit=7");
      const used = new Set([device.id, ...items.map((item) => item.id)]);
      items = items.concat(popular.items.filter((item) => !used.has(item.id)));
    }
    items = items.slice(0, 3);
    if (items.length === 0) return;
    relatedGrid.innerHTML = items.map(deviceCard).join("");
    relatedSection.hidden = false;
  } catch {
    // Блок похожих товаров необязателен — страница остаётся работоспособной.
  }
}

async function init() {
  if (!Number.isInteger(deviceId) || deviceId <= 0) {
    renderNotFound();
    return;
  }

  try {
    const device = await api(`/api/devices/${deviceId}`);
    document.title = `${device.name} — ДомРазум`;
    renderDevice(device);
    loadRelated(device);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      renderNotFound();
    } else {
      root.innerHTML = `
        <div class="state-box">
          <h1>Не удалось открыть устройство</h1>
          <p>Сервер не ответил. Проверьте подключение и обновите страницу.</p>
          <button class="btn" type="button" id="retry-device">Повторить</button>
        </div>`;
      document.querySelector("#retry-device")?.addEventListener("click", init);
    }
  }
}

init();
