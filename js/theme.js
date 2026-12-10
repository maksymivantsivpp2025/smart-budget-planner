(function () {
  'use strict';

  var STORAGE_KEY = 'sb_theme';

  function getSavedTheme() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        return saved;
      }
    } catch (e) {
      // Ігноруємо помилку доступу до localStorage у приватному режимі
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
      return 'light';
    }
    return 'dark';
  }

  function applyTheme(theme) {
    var isDark = theme === 'dark';
    var root = document.documentElement;
    root.classList.toggle('dark', isDark);

    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#020617' : '#f8fafc');
    }

    var toggleBtn = document.getElementById('theme-toggle');
    var sunIcon = document.getElementById('theme-icon-sun');
    var moonIcon = document.getElementById('theme-icon-moon');
    var labelEl = document.getElementById('theme-toggle-label');

    if (toggleBtn) {
      toggleBtn.setAttribute('aria-pressed', String(isDark));
      toggleBtn.setAttribute(
        'aria-label',
        isDark ? 'Увімкнути світлу тему оформлення' : 'Увімкнути темну тему оформлення'
      );
      toggleBtn.setAttribute(
        'title',
        isDark ? 'Перемкнути на світлу тему' : 'Перемкнути на темну тему'
      );
    }

    if (sunIcon && moonIcon) {
      sunIcon.classList.toggle('hidden', !isDark);
      moonIcon.classList.toggle('hidden', isDark);
    }

    if (labelEl) {
      labelEl.textContent = isDark ? 'Світла' : 'Темна';
    }

    window.dispatchEvent(new CustomEvent('sb:themechange', { detail: { theme: theme } }));
  }

  document.addEventListener('DOMContentLoaded', function () {
    var currentTheme = document.documentElement.classList.contains('dark') ? 'dark' : getSavedTheme();
    applyTheme(currentTheme);

    var toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', function () {
        var isCurrentlyDark = document.documentElement.classList.contains('dark');
        var nextTheme = isCurrentlyDark ? 'light' : 'dark';
        try {
          window.localStorage.setItem(STORAGE_KEY, nextTheme);
        } catch (e) {
          // Продовжуємо роботу без падіння
        }
        applyTheme(nextTheme);
      });
    }
  });
})();
