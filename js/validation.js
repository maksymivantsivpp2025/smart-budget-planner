(function () {
  'use strict';

  var REGEX_NAME = /^[А-ЯІЇЄҐа-яіїєґA-Za-z'’ʼ\- ]{2,60}$/;
  var REGEX_EMAIL = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  var REGEX_PHONE = /^\+380\d{9}$/;

  function normalizePhone(value) {
    var cleaned = String(value || '').replace(/[\s\-()]/g, '');
    if (/^0\d{9}$/.test(cleaned)) {
      return '+38' + cleaned;
    }
    if (/^380\d{9}$/.test(cleaned)) {
      return '+' + cleaned;
    }
    return cleaned;
  }

  function setFieldState(inputEl, errorEl, isValid, errorMsg) {
    if (!inputEl) {
      return isValid;
    }

    var baseClasses = ['border-slate-300', 'dark:border-slate-700'];
    var errorClasses = ['border-rose-600', 'dark:border-rose-500', 'ring-1', 'ring-rose-500/40'];
    var successClasses = ['border-emerald-600', 'dark:border-emerald-500'];

    baseClasses.forEach(function (c) { inputEl.classList.remove(c); });
    errorClasses.forEach(function (c) { inputEl.classList.remove(c); });
    successClasses.forEach(function (c) { inputEl.classList.remove(c); });

    if (isValid) {
      successClasses.forEach(function (c) { inputEl.classList.add(c); });
      inputEl.setAttribute('aria-invalid', 'false');
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }
    } else {
      errorClasses.forEach(function (c) { inputEl.classList.add(c); });
      inputEl.setAttribute('aria-invalid', 'true');
      if (errorEl) {
        errorEl.textContent = errorMsg || 'Перевірте коректність значення.';
        errorEl.classList.remove('hidden');
      }
    }
    return isValid;
  }

  function resetFieldNeutral(inputEl, errorEl) {
    if (!inputEl) {
      return;
    }
    inputEl.classList.remove(
      'border-rose-600', 'dark:border-rose-500', 'ring-1', 'ring-rose-500/40',
      'border-emerald-600', 'dark:border-emerald-500'
    );
    inputEl.classList.add('border-slate-300', 'dark:border-slate-700');
    inputEl.removeAttribute('aria-invalid');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('contact-form');
    if (!form) {
      return;
    }

    var nameInput = document.getElementById('contact-name');
    var emailInput = document.getElementById('contact-email');
    var phoneInput = document.getElementById('contact-phone');
    var topicSelect = document.getElementById('contact-topic');
    var messageInput = document.getElementById('contact-message');
    var consentInput = document.getElementById('contact-consent');
    var counterEl = document.getElementById('contact-message-counter');

    var nameErr = document.getElementById('error-contact-name');
    var emailErr = document.getElementById('error-contact-email');
    var phoneErr = document.getElementById('error-contact-phone');
    var topicErr = document.getElementById('error-contact-topic');
    var messageErr = document.getElementById('error-contact-message');
    var consentErr = document.getElementById('error-contact-consent');

    var modal = document.getElementById('success-modal');
    var modalSummary = document.getElementById('modal-summary-text');
    var modalCloseBtn = document.getElementById('modal-close-btn');
    var modalConfirmBtn = document.getElementById('modal-confirm-btn');
    var lastFocused = null;

    function validateName() {
      var val = nameInput.value.trim();
      var ok = REGEX_NAME.test(val);
      return setFieldState(
        nameInput,
        nameErr,
        ok,
        'Вкажіть ім’я (2–60 літер українського або латинського алфавіту).'
      );
    }

    function validateEmail() {
      var val = emailInput.value.trim();
      var ok = REGEX_EMAIL.test(val);
      return setFieldState(
        emailInput,
        emailErr,
        ok,
        'Введіть коректну електронну адресу, наприклад: name@domain.ua.'
      );
    }

    function validatePhone() {
      var normalized = normalizePhone(phoneInput.value);
      phoneInput.value = normalized;
      var ok = REGEX_PHONE.test(normalized);
      return setFieldState(
        phoneInput,
        phoneErr,
        ok,
        'Формат номера має відповідати +380XXXXXXXXX (наприклад, +380671234567).'
      );
    }

    function validateTopic() {
      var ok = Boolean(topicSelect.value && topicSelect.value.trim().length > 0);
      return setFieldState(topicSelect, topicErr, ok, 'Оберіть тему звернення зі списку.');
    }

    function validateMessage() {
      var len = messageInput.value.trim().length;
      var ok = len >= 10 && len <= 500;
      return setFieldState(
        messageInput,
        messageErr,
        ok,
        'Повідомлення має містити від 10 до 500 символів.'
      );
    }

    function validateConsent() {
      var ok = Boolean(consentInput.checked);
      if (consentErr) {
        consentErr.textContent = ok ? '' : 'Підтвердіть згоду на опрацювання звернення.';
        consentErr.classList.toggle('hidden', ok);
      }
      consentInput.setAttribute('aria-invalid', String(!ok));
      return ok;
    }

    function updateCounter() {
      if (!counterEl || !messageInput) {
        return;
      }
      counterEl.textContent = messageInput.value.length + ' / 500';
    }

    nameInput.addEventListener('blur', validateName);
    emailInput.addEventListener('blur', validateEmail);
    phoneInput.addEventListener('blur', validatePhone);
    topicSelect.addEventListener('change', validateTopic);
    messageInput.addEventListener('input', function () {
      updateCounter();
      if (messageInput.getAttribute('aria-invalid') === 'true') {
        validateMessage();
      }
    });
    messageInput.addEventListener('blur', validateMessage);
    consentInput.addEventListener('change', validateConsent);

    function openSuccessModal(senderName, topicLabel) {
      if (!modal) {
        return;
      }
      lastFocused = document.activeElement;
      if (modalSummary) {
        modalSummary.textContent =
          'Дякуємо, ' + senderName + '! Ваш запит за темою «' + topicLabel + '» успішно перевірено та зафіксовано.';
      }
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.classList.add('overflow-hidden');
      if (modalConfirmBtn) {
        modalConfirmBtn.focus();
      }
    }

    function closeSuccessModal() {
      if (!modal || modal.classList.contains('hidden')) {
        return;
      }
      modal.classList.add('hidden');
      modal.classList.remove('flex');
      document.body.classList.remove('overflow-hidden');
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    if (modalCloseBtn) {
      modalCloseBtn.addEventListener('click', closeSuccessModal);
    }
    if (modalConfirmBtn) {
      modalConfirmBtn.addEventListener('click', closeSuccessModal);
    }
    if (modal) {
      modal.addEventListener('click', function (event) {
        if (event.target === modal) {
          closeSuccessModal();
        }
      });
    }
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        closeSuccessModal();
      }
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var v1 = validateName();
      var v2 = validateEmail();
      var v3 = validatePhone();
      var v4 = validateTopic();
      var v5 = validateMessage();
      var v6 = validateConsent();

      if (!(v1 && v2 && v3 && v4 && v5 && v6)) {
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) {
          firstInvalid.focus();
        }
        if (window.SBToast) {
          window.SBToast.show('Перевірте підсвічені поля форми перед надсиланням.', 'error');
        }
        return;
      }

      var submittedName = nameInput.value.trim();
      var selectedOption = topicSelect.options[topicSelect.selectedIndex];
      var topicText = selectedOption ? selectedOption.text : topicSelect.value;

      form.reset();
      updateCounter();
      [nameInput, emailInput, phoneInput, topicSelect, messageInput].forEach(function (el, idx) {
        var errs = [nameErr, emailErr, phoneErr, topicErr, messageErr];
        resetFieldNeutral(el, errs[idx]);
      });
      if (consentErr) {
        consentErr.textContent = '';
        consentErr.classList.add('hidden');
      }
      consentInput.removeAttribute('aria-invalid');

      openSuccessModal(submittedName, topicText);
    });

    updateCounter();
  });
})();
