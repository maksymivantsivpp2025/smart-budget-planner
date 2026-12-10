(function () {
  'use strict';

  var SAVED_KEY = 'sb_saved_strategies_v1';
  var allStrategies = [];
  var activeCategory = 'Усі';
  var savedIds = [];
  var lastModalTrigger = null;

  function loadSavedIds() {
    var stored = window.SBDataService.readStorage(SAVED_KEY, []);
    savedIds = Array.isArray(stored.data) ? stored.data : [];
    updateSavedCounter();
  }

  function updateSavedCounter() {
    var badge = document.getElementById('saved-strategies-count');
    if (badge) {
      badge.textContent = String(savedIds.length);
    }
  }

  function toggleSaved(id) {
    var idx = savedIds.indexOf(id);
    if (idx === -1) {
      savedIds.push(id);
      if (window.SBToast) window.SBToast.show('Стратегію додано в обране.', 'success');
    } else {
      savedIds.splice(idx, 1);
      if (window.SBToast) window.SBToast.show('Стратегію видалено з обраного.', 'info');
    }
    window.SBDataService.writeStorage(SAVED_KEY, savedIds);
    updateSavedCounter();
    renderStrategies();
  }

  function openStrategyModal(item, triggerEl) {
    var modal = document.getElementById('strategy-modal');
    if (!modal) return;
    lastModalTrigger = triggerEl || document.activeElement;

    document.getElementById('strategy-modal-badge').textContent = item.category + ' • ' + item.difficulty;
    document.getElementById('strategy-modal-title').textContent = item.title;
    document.getElementById('strategy-modal-summary').textContent = item.summary;
    document.getElementById('strategy-modal-pros').textContent = item.pros;

    var stepsList = document.getElementById('strategy-modal-steps');
    stepsList.textContent = '';
    (item.steps || []).forEach(function (step) {
      var li = document.createElement('li');
      li.className = 'text-sm text-slate-700 dark:text-slate-300 leading-relaxed';
      li.textContent = step;
      stepsList.appendChild(li);
    });

    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.body.classList.add('overflow-hidden');

    var closeBtn = document.getElementById('strategy-modal-close');
    if (closeBtn) closeBtn.focus();
  }

  function closeStrategyModal() {
    var modal = document.getElementById('strategy-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.classList.remove('overflow-hidden');
    if (lastModalTrigger && typeof lastModalTrigger.focus === 'function') {
      lastModalTrigger.focus();
    }
  }

  function renderCategoryFilters() {
    var box = document.getElementById('strategy-category-filters');
    if (!box) return;
    box.textContent = '';

    var categories = ['Усі'];
    allStrategies.forEach(function (s) {
      if (categories.indexOf(s.category) === -1) {
        categories.push(s.category);
      }
    });

    categories.forEach(function (cat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      var isActive = cat === activeCategory;
      btn.setAttribute('aria-pressed', String(isActive));
      btn.className = 'px-4 py-2 rounded-full text-sm font-semibold transition min-h-[44px] ' + (
        isActive
          ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950'
          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-emerald-500'
      );
      btn.textContent = cat;
      btn.addEventListener('click', function () {
        activeCategory = cat;
        renderCategoryFilters();
        renderStrategies();
      });
      box.appendChild(btn);
    });
  }

  function renderStrategies() {
    var grid = document.getElementById('strategies-grid');
    var emptyBox = document.getElementById('strategies-empty');
    var countEl = document.getElementById('strategies-visible-count');
    if (!grid) return;

    var query = ((document.getElementById('strategy-search') || {}).value || '').trim().toLowerCase();
    var difficulty = (document.getElementById('strategy-difficulty') || {}).value || 'all';
    var savedOnly = Boolean((document.getElementById('strategy-saved-only') || {}).checked);
    var sortBy = (document.getElementById('strategy-sort') || {}).value || 'rate-desc';

    var list = allStrategies.filter(function (item) {
      if (activeCategory !== 'Усі' && item.category !== activeCategory) return false;
      if (difficulty !== 'all' && item.difficulty !== difficulty) return false;
      if (savedOnly && savedIds.indexOf(item.id) === -1) return false;
      if (query) {
        var hay = (item.title + ' ' + item.summary + ' ' + item.category + ' ' + item.tag).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    list.sort(function (a, b) {
      if (sortBy === 'rate-asc') return a.recommendedSavingsRate - b.recommendedSavingsRate;
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title, 'uk');
      return b.recommendedSavingsRate - a.recommendedSavingsRate;
    });

    if (countEl) {
      countEl.textContent = 'Показано ' + list.length + ' із ' + allStrategies.length + ' стратегій';
    }

    grid.textContent = '';
    if (list.length === 0) {
      if (emptyBox) emptyBox.classList.remove('hidden');
      return;
    }
    if (emptyBox) emptyBox.classList.add('hidden');

    list.forEach(function (item) {
      var isBookmarked = savedIds.indexOf(item.id) !== -1;
      var card = document.createElement('article');
      card.className = 'rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-soft-card dark:shadow-dark-card flex flex-col justify-between transition hover:border-emerald-500/70';

      var top = document.createElement('div');
      var headRow = document.createElement('div');
      headRow.className = 'flex items-center justify-between gap-2 mb-3';

      var catBadge = document.createElement('span');
      catBadge.className = 'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800';
      catBadge.textContent = item.category;

      var bmBtn = document.createElement('button');
      bmBtn.type = 'button';
      bmBtn.className = 'min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border transition ' + (
        isBookmarked
          ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500'
      );
      bmBtn.setAttribute('aria-pressed', String(isBookmarked));
      bmBtn.setAttribute('aria-label', (isBookmarked ? 'Прибрати з обраного: ' : 'Додати в обране: ') + item.title);
      var bmIcon = document.createElement('i');
      bmIcon.className = (isBookmarked ? 'fas' : 'far') + ' fa-bookmark text-sm';
      bmIcon.setAttribute('aria-hidden', 'true');
      bmBtn.appendChild(bmIcon);
      bmBtn.addEventListener('click', function () { toggleSaved(item.id); });

      headRow.appendChild(catBadge);
      headRow.appendChild(bmBtn);

      var title = document.createElement('h2');
      title.className = 'font-display font-bold text-lg text-slate-900 dark:text-white mb-2';
      title.textContent = item.title;

      var summary = document.createElement('p');
      summary.className = 'text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4';
      summary.textContent = item.summary;

      top.appendChild(headRow);
      top.appendChild(title);
      top.appendChild(summary);

      var bottom = document.createElement('div');
      bottom.className = 'pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3';

      var metaSpan = document.createElement('span');
      metaSpan.className = 'text-xs font-semibold text-slate-700 dark:text-slate-300';
      metaSpan.textContent = item.difficulty + ' • +' + item.recommendedSavingsRate + '% резерв';

      var detailsBtn = document.createElement('button');
      detailsBtn.type = 'button';
      detailsBtn.className = 'px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white dark:bg-emerald-500 dark:hover:bg-emerald-400 dark:text-slate-950 transition min-h-[44px]';
      detailsBtn.textContent = 'Кроки плану';
      detailsBtn.addEventListener('click', function () {
        openStrategyModal(item, detailsBtn);
      });

      bottom.appendChild(metaSpan);
      bottom.appendChild(detailsBtn);

      card.appendChild(top);
      card.appendChild(bottom);
      grid.appendChild(card);
    });
  }

  function fetchStrategies() {
    var grid = document.getElementById('strategies-grid');
    var errorBox = document.getElementById('strategies-error');
    if (errorBox) errorBox.classList.add('hidden');

    window.SBDataService.loadData().then(function (data) {
      allStrategies = (data && Array.isArray(data.strategies)) ? data.strategies : [];
      loadSavedIds();
      renderCategoryFilters();
      renderStrategies();
    }).catch(function () {
      if (grid) grid.textContent = '';
      if (errorBox) errorBox.classList.remove('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var grid = document.getElementById('strategies-grid');
    if (!grid || !window.SBDataService) {
      return;
    }

    fetchStrategies();

    var searchEl = document.getElementById('strategy-search');
    if (searchEl) searchEl.addEventListener('input', renderStrategies);

    ['strategy-difficulty', 'strategy-saved-only', 'strategy-sort'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('change', renderStrategies);
    });

    var retryBtn = document.getElementById('strategies-retry-btn');
    if (retryBtn) retryBtn.addEventListener('click', fetchStrategies);

    var resetBtn = document.getElementById('strategies-reset-filters');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        activeCategory = 'Усі';
        if (searchEl) searchEl.value = '';
        var diffEl = document.getElementById('strategy-difficulty');
        if (diffEl) diffEl.value = 'all';
        var savedEl = document.getElementById('strategy-saved-only');
        if (savedEl) savedEl.checked = false;
        renderCategoryFilters();
        renderStrategies();
      });
    }

    var closeModalBtn = document.getElementById('strategy-modal-close');
    if (closeModalBtn) closeModalBtn.addEventListener('click', closeStrategyModal);

    var modal = document.getElementById('strategy-modal');
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeStrategyModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeStrategyModal();
    });
  });
})();
