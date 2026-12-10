(function () {
  'use strict';

  var toastTimer = null;

  function showToast(message, variant) {
    var existing = document.getElementById('sb-toast-container');
    if (existing) {
      existing.remove();
    }
    if (toastTimer) {
      window.clearTimeout(toastTimer);
    }

    var toast = document.createElement('div');
    toast.id = 'sb-toast-container';
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    var colorClasses = 'bg-slate-900 text-white border border-emerald-500/60 dark:bg-slate-800';
    if (variant === 'error') {
      colorClasses = 'bg-rose-800 text-white border border-rose-400';
    } else if (variant === 'info') {
      colorClasses = 'bg-slate-800 text-white border border-sky-400';
    }

    toast.className = 'sb-toast flex items-center gap-3 text-sm font-medium ' + colorClasses;

    var icon = document.createElement('i');
    icon.setAttribute('aria-hidden', 'true');
    if (variant === 'error') {
      icon.className = 'fas fa-triangle-exclamation text-rose-200';
    } else if (variant === 'info') {
      icon.className = 'fas fa-circle-info text-sky-300';
    } else {
      icon.className = 'fas fa-circle-check text-emerald-400';
    }

    var textSpan = document.createElement('span');
    textSpan.textContent = String(message || '');

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ml-2 text-slate-300 hover:text-white p-1 rounded focus-visible:ring-2 focus-visible:ring-emerald-400';
    closeBtn.setAttribute('aria-label', 'Закрити сповіщення');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () {
      toast.remove();
    });

    toast.appendChild(icon);
    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    document.body.appendChild(toast);

    toastTimer = window.setTimeout(function () {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 4200);
  }

  window.SBToast = {
    show: showToast
  };

  function initMobileMenu() {
    var toggleBtn = document.getElementById('mobile-menu-toggle');
    var mobileMenu = document.getElementById('mobile-menu');
    var barsIcon = document.getElementById('menu-icon-bars');
    var closeIcon = document.getElementById('menu-icon-close');

    if (!toggleBtn || !mobileMenu) {
      return;
    }

    function setOpen(open) {
      mobileMenu.classList.toggle('hidden', !open);
      toggleBtn.setAttribute('aria-expanded', String(open));
      toggleBtn.setAttribute('aria-label', open ? 'Закрити навігаційне меню' : 'Відкрити навігаційне меню');
      if (barsIcon && closeIcon) {
        barsIcon.classList.toggle('hidden', open);
        closeIcon.classList.toggle('hidden', !open);
      }
    }

    toggleBtn.addEventListener('click', function () {
      var isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
      setOpen(!isOpen);
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && toggleBtn.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggleBtn.focus();
      }
    });

    mobileMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        setOpen(false);
      });
    });
  }

  function initCurrencyConverter() {
    var amountInput = document.getElementById('cc-amount');
    var fromSelect = document.getElementById('cc-from');
    var toSelect = document.getElementById('cc-to');
    var swapBtn = document.getElementById('cc-swap');
    var resultEl = document.getElementById('cc-result');
    var rateEl = document.getElementById('cc-rate-note');
    var errorEl = document.getElementById('cc-error');

    if (!amountInput || !fromSelect || !toSelect || !resultEl || !window.SBDataService) {
      return;
    }

    var rates = { UAH: 1, USD: 41.65, EUR: 44.10, PLN: 10.35 };
    var updatedLabel = '2026-12-11';

    function calculate() {
      var raw = amountInput.value.trim();
      var amount = Number(raw);
      if (raw === '' || !Number.isFinite(amount) || amount < 0 || amount > 1000000000) {
        if (errorEl) {
          errorEl.textContent = 'Введіть коректну суму від 0 до 1 000 000 000.';
          errorEl.classList.remove('hidden');
        }
        resultEl.textContent = '—';
        return;
      }
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.classList.add('hidden');
      }

      var fromCode = rates[fromSelect.value] ? fromSelect.value : 'UAH';
      var toCode = rates[toSelect.value] ? toSelect.value : 'USD';

      var amountInUAH = amount * rates[fromCode];
      var converted = amountInUAH / rates[toCode];
      var unitRate = rates[fromCode] / rates[toCode];

      resultEl.textContent = window.SBDataService.formatNumber(converted, 2) + ' ' + toCode;
      if (rateEl) {
        rateEl.textContent = '1 ' + fromCode + ' = ' + unitRate.toFixed(4) + ' ' + toCode + ' (дані: ' + updatedLabel + ')';
      }
    }

    window.SBDataService.loadData().then(function (data) {
      if (data && data.currencyRates && data.currencyRates.ratesToUAH) {
        rates = data.currencyRates.ratesToUAH;
        updatedLabel = data.currencyRates.updatedAt || updatedLabel;
      }
      calculate();
    }).catch(function () {
      calculate();
    });

    amountInput.addEventListener('input', calculate);
    fromSelect.addEventListener('change', calculate);
    toSelect.addEventListener('change', calculate);

    if (swapBtn) {
      swapBtn.addEventListener('click', function () {
        var prevFrom = fromSelect.value;
        fromSelect.value = toSelect.value;
        toSelect.value = prevFrom;
        calculate();
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initMobileMenu();
    initCurrencyConverter();
  });
})();
