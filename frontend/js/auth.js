import { api } from "./api.js";

const form = document.querySelector("#auth-form");
const mode = document.body.dataset.page === "register" ? "register" : "login";
const alertBox = document.querySelector("#auth-alert");
const submitButton = document.querySelector("#auth-submit");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-я]{2,}$/;

const fields = {
  name: {
    input: document.querySelector("#auth-name"),
    error: document.querySelector("#auth-name-error"),
    validate(value) {
      const name = value.trim();
      if (name.length < 2) return "Укажите имя — хотя бы 2 символа";
      if (name.length > 60) return "Имя слишком длинное";
      return "";
    },
  },
  email: {
    input: document.querySelector("#auth-email"),
    error: document.querySelector("#auth-email-error"),
    validate(value) {
      if (!value.trim()) return "Введите email";
      if (!EMAIL_RE.test(value.trim())) return "Проверьте адрес: например, name@mail.ru";
      return "";
    },
  },
  password: {
    input: document.querySelector("#auth-password"),
    error: document.querySelector("#auth-password-error"),
    validate(value) {
      if (!value) return "Введите пароль";
      if (mode === "register") {
        if (value.length < 8) return "Пароль должен содержать минимум 8 символов";
        if (value.length > 64) return "Пароль длиннее 64 символов";
        if (!/[A-Za-zА-Яа-яЁё]/.test(value) || !/\d/.test(value)) {
          return "Пароль должен содержать букву и цифру";
        }
      }
      return "";
    },
  },
  confirm: {
    input: document.querySelector("#auth-confirm"),
    error: document.querySelector("#auth-confirm-error"),
    validate(value) {
      if (!value) return "Повторите пароль";
      if (value !== fields.password.input.value) return "Пароли не совпадают";
      return "";
    },
  },
};

const activeFields = Object.values(fields).filter((field) => field.input);

function showError(field, message) {
  field.input.setAttribute("aria-invalid", message ? "true" : "false");
  field.error.textContent = message;
}

function validateForm() {
  let firstInvalid = null;
  activeFields.forEach((field) => {
    const message = field.validate(field.input.value);
    showError(field, message);
    if (message && !firstInvalid) firstInvalid = field.input;
  });
  return firstInvalid;
}

activeFields.forEach((field) => {
  field.input.addEventListener("input", () => {
    if (field.input.getAttribute("aria-invalid") === "true") {
      showError(field, field.validate(field.input.value));
    }
  });
});

function safeNextPath() {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  return "/profile";
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();
  alertBox.className = "form-alert";
  alertBox.textContent = "";

  const firstInvalid = validateForm();
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = mode === "register" ? "Создаём аккаунт…" : "Входим…";

  try {
    if (mode === "register") {
      await api("/api/register", {
        method: "POST",
        body: {
          name: fields.name.input.value.trim(),
          email: fields.email.input.value.trim(),
          password: fields.password.input.value,
        },
      });
    } else {
      await api("/api/login", {
        method: "POST",
        body: {
          email: fields.email.input.value.trim(),
          password: fields.password.input.value,
        },
      });
    }
    window.location.href = safeNextPath();
  } catch (error) {
    alertBox.className = "form-alert is-error is-visible";
    alertBox.textContent = error.message || "Не удалось выполнить вход. Попробуйте ещё раз.";
    submitButton.disabled = false;
    submitButton.textContent = mode === "register" ? "Зарегистрироваться" : "Войти";
  }
});
