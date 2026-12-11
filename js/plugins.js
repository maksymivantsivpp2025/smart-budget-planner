(function () {
  'use strict';

  function initSwiperTestimonials() {
    var swiperContainer = document.querySelector('.testimonials-swiper');
    if (!swiperContainer || typeof window.Swiper !== 'function') {
      return;
    }

    new window.Swiper(swiperContainer, {
      slidesPerView: 1,
      spaceBetween: 24,
      loop: true,
      speed: 600,
      autoplay: {
        delay: 4200,
        disableOnInteraction: false,
        pauseOnMouseEnter: true
      },
      pagination: {
        el: '.testimonials-pagination',
        clickable: true
      },
      navigation: {
        nextEl: '.testimonials-next',
        prevEl: '.testimonials-prev'
      },
      breakpoints: {
        768: { slidesPerView: 2 },
        1024: { slidesPerView: 3 }
      }
    });
  }

  function initHomeFeaturedStrategies() {
    var container = document.getElementById('home-featured-strategies');
    if (!container || !window.SBDataService) {
      return;
    }

    window.SBDataService.loadData().then(function (data) {
      var list = (data && Array.isArray(data.strategies)) ? data.strategies.slice(0, 3) : [];
      if (list.length === 0) {
        return;
      }
      container.textContent = '';

      list.forEach(function (item) {
        var card = document.createElement('article');
        card.className = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-soft-card dark:shadow-dark-card flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-emerald-500/60';

        var top = document.createElement('div');

        var badgeRow = document.createElement('div');
        badgeRow.className = 'flex items-center justify-between gap-2 mb-3';

        var catBadge = document.createElement('span');
        catBadge.className = 'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800';
        catBadge.textContent = item.category;

        var rateBadge = document.createElement('span');
        rateBadge.className = 'text-xs font-semibold text-amber-700 dark:text-amber-300';
        rateBadge.textContent = 'Норма: +' + item.recommendedSavingsRate + '%';

        badgeRow.appendChild(catBadge);
        badgeRow.appendChild(rateBadge);

        var title = document.createElement('h3');
        title.className = 'font-display font-bold text-lg text-slate-900 dark:text-white mb-2';
        title.textContent = item.title;

        var desc = document.createElement('p');
        desc.className = 'text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4';
        desc.textContent = item.summary;

        top.appendChild(badgeRow);
        top.appendChild(title);
        top.appendChild(desc);

        var footerLink = document.createElement('a');
        footerLink.href = 'strategies.html';
        footerLink.className = 'inline-flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400 hover:underline min-h-[44px]';
        footerLink.textContent = 'Детальніше у каталозі →';

        card.appendChild(top);
        card.appendChild(footerLink);
        container.appendChild(card);
      });
    }).catch(function () {
      container.textContent = '';
      var fallback = document.createElement('p');
      fallback.className = 'text-sm text-slate-600 dark:text-slate-300 col-span-full';
      fallback.textContent = 'Не вдалося асинхронно завантажити шаблони з data.json. Відкрийте проєкт через локальний або хмарний вебсервер.';
      container.appendChild(fallback);
    });
  }

  function initFancyboxGallery() {
    var galleryItems = document.querySelectorAll('[data-fancybox="sb-gallery"]');
    if (!galleryItems.length || !window.Fancybox) {
      return;
    }

    window.Fancybox.bind('[data-fancybox="sb-gallery"]', {
      Toolbar: {
        display: {
          left: ['infobar'],
          middle: [],
          right: ['slideshow', 'thumbs', 'close']
        }
      }
    });
  }

  function initAboutFaq() {
    var faqContainer = document.getElementById('faq-list');
    if (!faqContainer || !window.SBDataService) {
      return;
    }

    window.SBDataService.loadData().then(function (data) {
      var items = (data && Array.isArray(data.faq)) ? data.faq : [];
      if (!items.length) {
        return;
      }
      faqContainer.textContent = '';

      items.forEach(function (entry, index) {
        var details = document.createElement('details');
        details.className = 'group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-soft-card dark:shadow-none';
        if (index === 0) {
          details.open = true;
        }

        var summary = document.createElement('summary');
        summary.className = 'flex items-center justify-between gap-4 cursor-pointer list-none font-display font-bold text-base text-slate-900 dark:text-white min-h-[44px]';

        var qSpan = document.createElement('span');
        qSpan.textContent = entry.question;

        var icon = document.createElement('i');
        icon.className = 'fas fa-chevron-down text-xs text-emerald-700 dark:text-emerald-400 transition-transform duration-200 group-open:rotate-180 shrink-0';
        icon.setAttribute('aria-hidden', 'true');

        summary.appendChild(qSpan);
        summary.appendChild(icon);

        var answer = document.createElement('p');
        answer.className = 'mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-300 leading-relaxed';
        answer.textContent = entry.answer;

        details.appendChild(summary);
        details.appendChild(answer);
        faqContainer.appendChild(details);
      });
    }).catch(function () {
      faqContainer.textContent = '';
      var err = document.createElement('p');
      err.className = 'text-sm text-rose-700 dark:text-rose-400';
      err.textContent = 'Помилка завантаження блоку запитань із data.json.';
      faqContainer.appendChild(err);
    });
  }

  function initQRGenerator() {
    var qrBox = document.getElementById('qr-code-container');
    var urlInput = document.getElementById('qr-url-input');
    var generateBtn = document.getElementById('qr-generate-btn');
    var downloadBtn = document.getElementById('qr-download-btn');
    var fallbackLink = document.getElementById('qr-fallback-link');

    if (!qrBox || typeof window.QRCode !== 'function') {
      return;
    }

    function isValidHttpUrl(val) {
      try {
        var parsed = new URL(val);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
      } catch (e) {
        return false;
      }
    }

    function renderQR(url) {
      qrBox.textContent = '';
      new window.QRCode(qrBox, {
        text: url,
        width: 192,
        height: 192,
        colorDark: '#0f172a',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.H
      });
      if (fallbackLink) {
        fallbackLink.href = url;
        fallbackLink.textContent = url;
      }
    }

    var initialUrl = (urlInput && urlInput.value.trim()) || window.location.origin + '/';
    if (!isValidHttpUrl(initialUrl)) {
      initialUrl = 'https://smart-budget-planner-tau.vercel.app/';
      if (urlInput) {
        urlInput.value = initialUrl;
      }
    }
    renderQR(initialUrl);

    if (generateBtn && urlInput) {
      generateBtn.addEventListener('click', function () {
        var candidate = urlInput.value.trim();
        if (!isValidHttpUrl(candidate)) {
          if (window.SBToast) {
            window.SBToast.show('Вкажіть коректну URL-адресу з https:// або http://.', 'error');
          }
          urlInput.focus();
          return;
        }
        renderQR(candidate);
        if (window.SBToast) {
          window.SBToast.show('QR-код оновлено успішно.', 'success');
        }
      });
    }

    if (downloadBtn) {
      downloadBtn.addEventListener('click', function () {
        var canvas = qrBox.querySelector('canvas');
        var img = qrBox.querySelector('img');
        var dataUrl = canvas ? canvas.toDataURL('image/png') : (img ? img.src : '');
        if (!dataUrl) {
          if (window.SBToast) {
            window.SBToast.show('Спочатку згенеруйте QR-код.', 'error');
          }
          return;
        }
        var link = document.createElement('a');
        link.href = dataUrl;
        link.download = 'SmartBudget_QR.png';
        document.body.appendChild(link);
        link.click();
        link.remove();
        if (window.SBToast) {
          window.SBToast.show('QR-код збережено у PNG.', 'success');
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    initSwiperTestimonials();
    initHomeFeaturedStrategies();
    initFancyboxGallery();
    initAboutFaq();
    initQRGenerator();
  });
})();
