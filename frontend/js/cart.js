import { api, ApiError, escapeHtml, formatPrice, plural } from "./api.js";
import { refreshHeader, showToast } from "./common.js";

const root = document.querySelector("#cart-root");

// Ключ оформления: повтор с тем же ключом не создаст второй заказ
let orderKey = null;

function renderLoading() {
  root.innerHTML = `
    <div class="loading-block" role="status">
      <span class="spinner" aria-hidden="true"></span>
      <span>Загружаем корзину…</span>
    </div>`;
}

function renderGuest() {
  root.innerHTML = `
    <div class="state-box">
      <h2>Войдите, чтобы открыть корзину</h2>
      <p>Корзина привязана к аккаунту: выбранные устройства сохранятся и будут доступны с телефона или компьютера.</p>
      <div class="error-actions">
        <a class="btn" href="/login?next=%2Fcart">Войти</a>
        <a class="btn btn-ghost" href="/register?next=%2Fcart">Зарегистрироваться</a>
      </div>
    </div>`;
}

function renderEmpty() {
  root.innerHTML = `
    <div class="empty-state">
      <h2>Пока пусто</h2>
      <p>Добавьте устройства из каталога или соберите готовый набор в разделе «Сценарии».</p>
      <div class="error-actions">
        <a class="btn" href="/catalog">Перейти в каталог</a>
        <a class="btn btn-ghost" href="/scenarios">Собрать сценарий</a>
      </div>
    </div>`;
}

function renderCart(cart) {
  orderKey = null; // корзина изменилась, значит это уже другой заказ
  const items = cart.items
    .map(
      ({ device, quantity, line_total }) => `
        <li class="cart-item">
          <div class="cart-item-media">
            <img src="${escapeHtml(device.image)}" alt="${escapeHtml(device.name)}" width="208" height="164" loading="lazy">
          </div>
          <div>
            <h2><a href="/device?id=${device.id}">${escapeHtml(device.name)}</a></h2>
            <p class="cart-item-meta">${escapeHtml(device.brand)} · ${escapeHtml(device.category)} · ${formatPrice(device.price)} за шт.</p>
            <div class="cart-item-controls">
              <div class="stepper stepper-small" aria-label="Количество: ${escapeHtml(device.name)}">
                <button type="button" data-decrease="${device.id}" aria-label="Уменьшить количество" ${quantity <= 1 ? "disabled" : ""}>−</button>
                <span class="qty-value" aria-live="polite">${quantity} шт.</span>
                <button type="button" data-increase="${device.id}" aria-label="Увеличить количество" ${quantity >= 10 ? "disabled" : ""}>+</button>
              </div>
              <button class="remove-button" type="button" data-remove="${device.id}">Удалить</button>
            </div>
          </div>
          <div class="cart-item-side">
            <span class="cart-line-total">${formatPrice(line_total)}</span>
          </div>
        </li>`,
    )
    .join("");

  root.innerHTML = `
    <div class="cart-layout">
      <section aria-label="Товары в корзине">
        <ul class="cart-list">${items}</ul>
      </section>
      <aside class="cart-summary" aria-label="Итог заказа">
        <h2>Итог заказа</h2>
        <div class="summary-row"><span>Товаров</span><strong>${cart.count} ${plural(cart.count, "шт.", "шт.", "шт.")}</strong></div>
        <div class="summary-row"><span>Доставка</span><strong>Бесплатно</strong></div>
        <div class="summary-row summary-total"><span>К оплате</span><strong>${formatPrice(cart.total)}</strong></div>
        <button class="btn btn-block" type="button" id="checkout-button">Оформить заказ</button>
        <p class="summary-note">Оплата при получении. Курьер свяжется в течение рабочего дня.</p>
        <div id="cart-alert" class="form-alert" role="alert"></div>
      </aside>
    </div>`;

  bindActions();
}

function bindActions() {
  root.querySelectorAll("[data-increase]").forEach((button) => {
    button.addEventListener("click", () => changeQuantity(Number(button.dataset.increase), 1));
  });
  root.querySelectorAll("[data-decrease]").forEach((button) => {
    button.addEventListener("click", () => changeQuantity(Number(button.dataset.decrease), -1));
  });
  root.querySelectorAll("[data-remove]").forEach((button) => {
    button.addEventListener("click", () => removeItem(Number(button.dataset.remove)));
  });
  document.querySelector("#checkout-button")?.addEventListener("click", checkout);
}

function currentQuantity(deviceId) {
  const button = root.querySelector(`[data-increase="${deviceId}"]`);
  if (!button) return 1;
  const block = button.closest(".stepper");
  const value = Number.parseInt(block.querySelector(".qty-value").textContent, 10);
  return Number.isNaN(value) ? 1 : value;
}

async function changeQuantity(deviceId, delta) {
  const nextQuantity = Math.min(10, Math.max(1, currentQuantity(deviceId) + delta));
  root.querySelectorAll("button").forEach((button) => {
    button.disabled = true;
  });

  try {
    const cart = await api(`/api/cart/${deviceId}`, {
      method: "PUT",
      body: { quantity: nextQuantity },
    });
    renderCart(cart);
    refreshHeader();
  } catch (error) {
    showToast(error.message || "Не удалось изменить количество", "error");
    await loadCart();
  }
}

async function removeItem(deviceId) {
  try {
    const cart = await api(`/api/cart/${deviceId}`, { method: "DELETE" });
    renderCart(cart);
    refreshHeader();
    showToast("Устройство удалено из корзины");
  } catch (error) {
    showToast(error.message || "Не удалось удалить устройство", "error");
  }
}

async function checkout() {
  const button = document.querySelector("#checkout-button");
  const alertBox = document.querySelector("#cart-alert");
  if (!button) return;

  button.disabled = true;
  button.textContent = "Оформляем…";
  alertBox.className = "form-alert";
  alertBox.textContent = "";

  try {
    orderKey ??= `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const order = await api("/api/orders", {
      method: "POST",
      headers: { "Idempotency-Key": orderKey },
    });
    orderKey = null;
    refreshHeader();
    root.innerHTML = `
      <div class="state-box">
        <span class="badge">Заказ оформлен</span>
        <h2>Спасибо! Заказ ${escapeHtml(order.number)} принят</h2>
        <p>Сумма заказа — ${formatPrice(order.total)}. Статус и состав заказа доступны в личном кабинете.</p>
        <div class="error-actions">
          <a class="btn" href="/profile">Перейти в кабинет</a>
          <a class="btn btn-ghost" href="/catalog">Вернуться в каталог</a>
        </div>
      </div>`;
    showToast(`Заказ ${order.number} оформлен`);
  } catch (error) {
    button.disabled = false;
    button.textContent = "Оформить заказ";
    alertBox.className = "form-alert is-error is-visible";
    alertBox.textContent = error.message || "Не удалось оформить заказ. Попробуйте ещё раз.";
  }
}

async function loadCart() {
  renderLoading();
  try {
    const cart = await api("/api/cart");
    if (cart.items.length === 0) {
      renderEmpty();
      return;
    }
    renderCart(cart);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      renderGuest();
      return;
    }
    root.innerHTML = `
      <div class="state-box">
        <h2>Корзина не загрузилась</h2>
        <p>Не удалось связаться с сервером. Проверьте соединение и повторите попытку.</p>
        <button class="btn" type="button" id="retry-cart">Повторить</button>
      </div>`;
    document.querySelector("#retry-cart")?.addEventListener("click", loadCart);
  }
}

loadCart();
