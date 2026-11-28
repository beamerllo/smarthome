import { api } from "./api.js";

const form = document.querySelector("#feedback-form");
const alertBox = document.querySelector("#feedback-alert");
const submitButton = document.querySelector("#feedback-submit");

const fields = {
  name: {
    input: document.querySelector("#feedback-name"),
    error: document.querySelector("#feedback-name-error"),
    validate(value) {
      if (value.trim().length < 2) return "Укажите имя — хотя бы 2 символа";
      if (value.trim().length > 60) return "Имя слишком длинное";
      return "";
    },
  },
  email: {
    input: document.querySelector("#feedback-email"),
    error: document.querySelector("#feedback-email-error"),
    validate(value) {
      if (!value.trim()) return "Укажите email для ответа";
      if (!/^[^\s@]+@[^\s@]+\.[A-Za-zА-Яа-я]{2,}$/.test(value.trim())) {
        return "Похоже, в адресе ошибка. Пример: name@mail.ru";
      }
      return "";
    },
  },
  message: {
    input: document.querySelector("#feedback-message"),
    error: document.querySelector("#feedback-message-error"),
    validate(value) {
      if (value.trim().length < 10) return "Опишите вопрос подробнее — минимум 10 символов";
      if (value.trim().length > 2000) return "Сообщение длиннее 2000 символов";
      return "";
    },
  },
};

const consent = {
  input: document.querySelector("#feedback-consent"),
  error: document.querySelector("#feedback-consent-error"),
  validate() {
    return this.input.checked ? "" : "Без согласия мы не сможем ответить";
  },
};

function showError(field, message) {
  field.input.setAttribute("aria-invalid", message ? "true" : "false");
  field.error.textContent = message;
}

function validateForm() {
  let firstInvalid = null;

  Object.values(fields).forEach((field) => {
    const message = field.validate(field.input.value);
    showError(field, message);
    if (message && !firstInvalid) firstInvalid = field.input;
  });

  const consentError = consent.validate();
  showError(consent, consentError);
  if (consentError && !firstInvalid) firstInvalid = consent.input;

  return firstInvalid;
}

Object.values(fields).forEach((field) => {
  field.input?.addEventListener("input", () => {
    if (field.input.getAttribute("aria-invalid") === "true") {
      showError(field, field.validate(field.input.value));
    }
  });
});

consent.input?.addEventListener("change", () => {
  if (consent.input.getAttribute("aria-invalid") === "true") {
    showError(consent, consent.validate());
  }
});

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
  submitButton.textContent = "Отправляем…";

  try {
    await api("/api/feedback", {
      method: "POST",
      body: {
        name: fields.name.input.value.trim(),
        email: fields.email.input.value.trim(),
        topic: document.querySelector("#feedback-topic").value,
        message: fields.message.input.value.trim(),
      },
    });

    const name = fields.name.input.value.trim();
    form.reset();
    Object.values(fields).forEach((field) => showError(field, ""));
    showError(consent, "");
    alertBox.className = "form-alert is-success is-visible";
    alertBox.textContent = `${name}, спасибо! Обращение сохранено — ответим на указанный email в течение рабочего дня.`;
    alertBox.focus?.();
  } catch (error) {
    alertBox.className = "form-alert is-error is-visible";
    alertBox.textContent =
      error.message || "Не удалось отправить обращение. Проверьте соединение и попробуйте снова.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Отправить обращение";
  }
});
