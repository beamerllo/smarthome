import { api, ApiError } from "./api.js";

let currentUser = null;

export function getCurrentUser() {
  return currentUser;
}

export async function refreshHeader() {
  const authLink = document.querySelector("[data-auth-link]");
  const cartCount = document.querySelector("[data-cart-count]");

  try {
    const data = await api("/api/me");
    currentUser = data.user;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) {
      console.error("Не удалось проверить сессию", error);
    }
    currentUser = null;
  }

  if (authLink) {
    authLink.href = currentUser ? "/profile" : "/login";
    authLink.textContent = currentUser ? "Кабинет" : "Войти";
  }

  if (!cartCount) return;

  if (!currentUser) {
    cartCount.hidden = true;
    cartCount.textContent = "0";
    return;
  }

  try {
    const cart = await api("/api/cart");
    cartCount.textContent = String(cart.count);
    cartCount.hidden = cart.count === 0;
  } catch (error) {
    console.error("Не удалось получить корзину", error);
    cartCount.hidden = true;
  }
}

export function showToast(message, type = "success") {
  let stack = document.querySelector(".toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "toast-stack";
    stack.setAttribute("role", "status");
    stack.setAttribute("aria-live", "polite");
    document.body.append(stack);
  }

  const toast = document.createElement("div");
  toast.className = type === "error" ? "toast is-error" : "toast";
  toast.textContent = message;
  stack.append(toast);

  window.setTimeout(() => {
    toast.remove();
    if (stack.childElementCount === 0) stack.remove();
  }, 4200);
}

export function initHeader() {
  refreshHeader().catch(() => {});

  const nav = document.querySelector("#main-nav");
  const toggle = document.querySelector("[data-menu-toggle]");
  const desktop = window.matchMedia("(min-width: 761px)");

  const setMenuOpen = (open) => {
    if (!nav || !toggle) return;
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };

  if (nav) {
    const current = window.location.pathname;
    nav.querySelectorAll("a").forEach((link) => {
      const target = new URL(link.href, window.location.origin).pathname;
      if (target === current) link.setAttribute("aria-current", "page");
    });
  }

  if (nav && toggle) {
    toggle.addEventListener("click", () => {
      setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        if (!desktop.matches) setMenuOpen(false);
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        setMenuOpen(false);
        toggle.focus();
      }
    });

    desktop.addEventListener("change", (event) => {
      if (event.matches) setMenuOpen(false);
    });
  }
}

initHeader();
