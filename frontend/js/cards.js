import { escapeHtml, formatPrice } from "./api.js";

export function deviceCard(device) {
  const badge = device.badge
    ? `<span class="badge">${escapeHtml(device.badge)}</span>`
    : "";

  return `
    <article class="device-card">
      <a class="card-media" href="/device?id=${device.id}" tabindex="-1" aria-hidden="true">
        <img src="${escapeHtml(device.image)}" alt="${escapeHtml(device.name)} — ${escapeHtml(device.category.toLowerCase())}" width="400" height="300" loading="lazy">
      </a>
      <div class="card-body">
        ${badge}
        <p class="eyebrow">${escapeHtml(device.category)} · ${escapeHtml(device.protocol)}</p>
        <h3><a href="/device?id=${device.id}">${escapeHtml(device.name)}</a></h3>
        <p class="card-desc">${escapeHtml(device.description)}</p>
        <div class="card-foot">
          <span class="price">${formatPrice(device.price)}</span>
          <a class="btn btn-ghost btn-small" href="/device?id=${device.id}">Подробнее</a>
        </div>
      </div>
    </article>`;
}

export function skeletonCards(count = 6) {
  return Array.from(
    { length: count },
    () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton skeleton-media"></div>
        <div class="skeleton skeleton-line wide"></div>
        <div class="skeleton skeleton-line"></div>
        <div class="skeleton skeleton-line short"></div>
      </div>`,
  ).join("");
}
