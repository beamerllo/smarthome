import { api, ApiError, escapeHtml, formatDate, formatPrice, plural } from "./api.js";

const root = document.querySelector("#profile-root");

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function renderOrders(orders) {
  if (orders.length === 0) {
    return `
      <div class="empty-state">
        <h2>Заказов пока нет</h2>
        <p>Когда оформите первый заказ, он появится здесь со статусом и составом.</p>
        <a class="btn" href="/catalog">Перейти в каталог</a>
      </div>`;
  }

  return `<div class="order-list">${orders
    .map(
      (order) => `
        <article class="order-card">
          <div class="order-head">
            <div>
              <span class="order-number">Заказ ${escapeHtml(order.number)}</span>
              <span class="order-date">${formatDate(order.created_at)}</span>
            </div>
            <span class="status">${escapeHtml(order.status)}</span>
          </div>
          <div class="order-items">
            ${order.items
              .map(
                (item) => `
                  <div class="order-item-row">
                    <span>${escapeHtml(item.title)} × ${item.quantity}</span>
                    <span>${formatPrice(item.price * item.quantity)}</span>
                  </div>`,
              )
              .join("")}
          </div>
          <div class="order-total">
            <span>Итого</span>
            <strong>${formatPrice(order.total)}</strong>
          </div>
        </article>`,
    )
    .join("")}</div>`;
}

function renderAdmin(orders) {
  return `
    <h2>Все заказы (администратор)</h2>
    <div id="admin-alert" class="form-alert" role="alert"></div>
    <div class="order-list">${orders
      .map(
        (order) => `
          <article class="order-card">
            <div class="order-head">
              <div>
                <span class="order-number">Заказ ${escapeHtml(order.number)}</span>
                <span class="order-date">${escapeHtml(order.email)} · ${formatPrice(order.total)}</span>
              </div>
              <span class="status">${escapeHtml(order.status)}</span>
            </div>
            ${order.next
              .map(
                (status) => `
                  <button class="btn btn-ghost btn-small" type="button"
                    data-order="${order.id}" data-status="${escapeHtml(status)}">${escapeHtml(status)}</button>`,
              )
              .join(" ")}
          </article>`,
      )
      .join("")}</div>`;
}

async function changeStatus(orderId, status) {
  try {
    await api(`/api/admin/orders/${orderId}`, { method: "PUT", body: { status } });
    await loadProfile();
  } catch (error) {
    const alertBox = document.querySelector("#admin-alert");
    alertBox.className = "form-alert is-error is-visible";
    alertBox.textContent = error.message;
  }
}

function renderProfile(user, orders, allOrders) {
  root.innerHTML = `
    <div class="profile-layout">
      <aside class="profile-card" aria-label="Данные аккаунта">
        <div class="avatar" aria-hidden="true">${escapeHtml(initials(user.name))}</div>
        <h2>${escapeHtml(user.name)}</h2>
        <p class="email">${escapeHtml(user.email)}</p>
        <p class="profile-meta">В ДомРазуме с ${formatDate(user.created_at)}</p>
        <button class="btn btn-ghost btn-block" type="button" id="logout-button">Выйти из аккаунта</button>
      </aside>
      <section aria-labelledby="orders-title">
        <div class="orders-head">
          <h2 id="orders-title">Мои заказы</h2>
          <span>${orders.length} ${plural(orders.length, "заказ", "заказа", "заказов")}</span>
        </div>
        ${renderOrders(orders)}
        ${user.is_admin ? renderAdmin(allOrders) : ""}
      </section>
    </div>`;

  document.querySelector("#logout-button")?.addEventListener("click", logout);
  root.querySelectorAll("[data-order]").forEach((button) => {
    button.addEventListener("click", () => changeStatus(button.dataset.order, button.dataset.status));
  });
}

async function logout() {
  const button = document.querySelector("#logout-button");
  if (button) {
    button.disabled = true;
    button.textContent = "Выходим…";
  }
  try {
    await api("/api/logout", { method: "POST" });
    window.location.href = "/";
  } catch {
    if (button) {
      button.disabled = false;
      button.textContent = "Выйти из аккаунта";
    }
  }
}

async function loadProfile() {
  try {
    const [me, orders] = await Promise.all([api("/api/me"), api("/api/orders")]);
    const all = me.user.is_admin ? await api("/api/admin/orders") : { items: [] };
    renderProfile(me.user, orders.items, all.items);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      window.location.href = "/login?next=%2Fprofile";
      return;
    }
    root.innerHTML = `
      <div class="state-box">
        <h2>Не удалось загрузить кабинет</h2>
        <p>Проверьте соединение с сервером и повторите попытку.</p>
        <button class="btn" type="button" id="retry-profile">Повторить</button>
      </div>`;
    document.querySelector("#retry-profile")?.addEventListener("click", loadProfile);
  }
}

loadProfile();
