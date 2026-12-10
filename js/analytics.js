(function () {
  'use strict';

  // Ініціалізація черги подій Vercel Web Analytics
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };

  // Підключаємо скрипт аналітики лише на продакшн-домені Vercel, щоб уникнути 404 на localhost / GitHub Pages
  if (typeof window !== 'undefined' && window.location && window.location.hostname.endsWith('.vercel.app')) {
    var script = document.createElement('script');
    script.defer = true;
    script.src = '/_vercel/insights/script.js';
    document.head.appendChild(script);
  }
})();
