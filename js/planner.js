(function () {
  'use strict';

  var STORAGE_KEY = 'sb_transactions_v1';
  var appData = null;
  var transactions = [];
  var doughnutChart = null;
  var barChart = null;
  var lastModalOpener = null;

  function todayISO() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, '0');
    var d = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function getCategoryMap(type) {
    var map = Object.create(null);
    if (!appData || !appData.categories) {
      return map;
    }
    var list = appData.categories[type] || [];
    list.forEach(function (cat) {
      map[cat.id] = cat;
    });
    return map;
  }

  function findCategory(type, categoryId) {
    var map = getCategoryMap(type);
    return map[categoryId] || {
      id: categoryId,
      name: 'Інше',
      color: '#64748b',
      icon: 'fa-tag',
      bucket: 'wants',
      recommendedShare: 10
    };
  }

  function saveTransactions() {
    window.SBDataService.writeStorage(STORAGE_KEY, transactions);
  }

  function populateCategorySelects() {
    if (!appData || !appData.categories) {
      return;
    }
    var selectedTypeEl = document.querySelector('input[name="tx-type"]:checked');
    var activeType = selectedTypeEl ? selectedTypeEl.value : 'expense';
    var formSelect = document.getElementById('tx-category');
    if (formSelect) {
      var prevVal = formSelect.value;
      formSelect.textContent = '';
      var list = appData.categories[activeType] || [];
      list.forEach(function (cat) {
        var opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        formSelect.appendChild(opt);
      });
      if (list.some(function (c) { return c.id === prevVal; })) {
        formSelect.value = prevVal;
      }
    }

    var filterSelect = document.getElementById('filter-category');
    if (filterSelect) {
      var prevFilter = filterSelect.value || 'all';
      filterSelect.textContent = '';
      var allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = 'Усі категорії';
      filterSelect.appendChild(allOpt);

      var combined = (appData.categories.expense || []).concat(appData.categories.income || []);
      combined.forEach(function (cat) {
        var opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        filterSelect.appendChild(opt);
      });
      filterSelect.value = prevFilter;
    }
  }

  function computeMetrics() {
    var totalIncome = 0;
    var totalExpense = 0;
    var expenseByCat = Object.create(null);
    var buckets = { needs: 0, wants: 0, savings: 0 };

    transactions.forEach(function (tx) {
      var amt = Number(tx.amount) || 0;
      if (tx.type === 'income') {
        totalIncome += amt;
      } else if (tx.type === 'expense') {
        totalExpense += amt;
        expenseByCat[tx.categoryId] = (expenseByCat[tx.categoryId] || 0) + amt;
        var cat = findCategory('expense', tx.categoryId);
        var bKey = cat.bucket || 'wants';
        buckets[bKey] = (buckets[bKey] || 0) + amt;
      }
    });

    var netBalance = totalIncome - totalExpense;
    var totalReserved = buckets.savings + Math.max(0, netBalance);
    var savingsRate = totalIncome > 0 ? Math.round((totalReserved / totalIncome) * 1000) / 10 : 0;

    return {
      totalIncome: window.SBDataService.roundMoney(totalIncome),
      totalExpense: window.SBDataService.roundMoney(totalExpense),
      netBalance: window.SBDataService.roundMoney(netBalance),
      expenseByCat: expenseByCat,
      buckets: buckets,
      totalReserved: window.SBDataService.roundMoney(totalReserved),
      savingsRate: savingsRate
    };
  }

  function updateKPIAndRule(metrics) {
    var fmt = window.SBDataService.formatUAH;
    var elInc = document.getElementById('kpi-income');
    var elExp = document.getElementById('kpi-expense');
    var elBal = document.getElementById('kpi-balance');
    var elRate = document.getElementById('kpi-savings-rate');
    var elWarning = document.getElementById('kpi-deficit-warning');

    if (elInc) {
      elInc.textContent = fmt(metrics.totalIncome);
    }
    if (elExp) {
      elExp.textContent = fmt(metrics.totalExpense);
    }
    if (elBal) {
      elBal.textContent = (metrics.netBalance > 0 ? '+' : '') + fmt(metrics.netBalance);
      elBal.classList.toggle('text-rose-700', metrics.netBalance < 0);
      elBal.classList.toggle('dark:text-rose-400', metrics.netBalance < 0);
      elBal.classList.toggle('text-emerald-700', metrics.netBalance >= 0);
      elBal.classList.toggle('dark:text-emerald-400', metrics.netBalance >= 0);
    }
    if (elRate) {
      elRate.textContent = metrics.savingsRate.toFixed(1) + '%';
    }
    if (elWarning) {
      if (metrics.totalIncome === 0 && metrics.totalExpense > 0) {
        elWarning.textContent = 'Увага: доходи за період ще не додані — відсоток заощаджень становить 0.0%.';
        elWarning.classList.remove('hidden');
      } else if (metrics.netBalance < 0) {
        elWarning.textContent = 'Дефіцит бюджету: витрати перевищують доходи на ' + fmt(Math.abs(metrics.netBalance)) + '.';
        elWarning.classList.remove('hidden');
      } else {
        elWarning.textContent = '';
        elWarning.classList.add('hidden');
      }
    }

    // Оновлення барів правила 50 / 30 / 20
    var base = metrics.totalIncome > 0 ? metrics.totalIncome : Math.max(metrics.totalExpense, 1);
    var pctNeeds = Math.min(100, Math.round((metrics.buckets.needs / base) * 1000) / 10);
    var pctWants = Math.min(100, Math.round((metrics.buckets.wants / base) * 1000) / 10);
    var pctSavings = Math.min(100, Math.round((metrics.totalReserved / base) * 1000) / 10);

    var needsText = document.getElementById('rule-needs-pct');
    var wantsText = document.getElementById('rule-wants-pct');
    var saveText = document.getElementById('rule-savings-pct');
    var needsBar = document.getElementById('rule-needs-bar');
    var wantsBar = document.getElementById('rule-wants-bar');
    var saveBar = document.getElementById('rule-savings-bar');

    if (needsText) needsText.textContent = pctNeeds.toFixed(1) + '% (' + fmt(metrics.buckets.needs) + ')';
    if (wantsText) wantsText.textContent = pctWants.toFixed(1) + '% (' + fmt(metrics.buckets.wants) + ')';
    if (saveText) saveText.textContent = pctSavings.toFixed(1) + '% (' + fmt(metrics.totalReserved) + ')';

    if (needsBar) needsBar.style.width = Math.min(100, pctNeeds) + '%';
    if (wantsBar) wantsBar.style.width = Math.min(100, pctWants) + '%';
    if (saveBar) saveBar.style.width = Math.min(100, pctSavings) + '%';
  }

  function getChartColors() {
    var isDark = document.documentElement.classList.contains('dark');
    return {
      text: isDark ? '#e2e8f0' : '#1e293b',
      muted: isDark ? '#94a3b8' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)',
      surfaceBorder: isDark ? '#0f172a' : '#ffffff'
    };
  }

  function renderCategoryBreakdown(expenseItems, totalExpense) {
    var listEl = document.getElementById('category-breakdown-list');
    if (!listEl) {
      return;
    }
    listEl.textContent = '';

    if (!expenseItems.length) {
      var emptyMsg = document.createElement('p');
      emptyMsg.className = 'text-sm text-slate-600 dark:text-slate-300';
      emptyMsg.textContent = 'Немає витрат для розбивки за категоріями.';
      listEl.appendChild(emptyMsg);
      return;
    }

    expenseItems.forEach(function (item) {
      var share = totalExpense > 0 ? ((item.total / totalExpense) * 100).toFixed(1) : '0.0';
      var row = document.createElement('div');
      row.className = 'flex items-center justify-between gap-2 text-sm py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-b-0';

      var left = document.createElement('div');
      left.className = 'flex items-center gap-2.5 min-w-0';

      var dot = document.createElement('span');
      dot.className = 'w-3 h-3 rounded-full shrink-0';
      dot.style.backgroundColor = item.category.color;

      var nameSpan = document.createElement('span');
      nameSpan.className = 'truncate font-medium text-slate-800 dark:text-slate-200';
      nameSpan.textContent = item.category.name;

      left.appendChild(dot);
      left.appendChild(nameSpan);

      var right = document.createElement('span');
      right.className = 'shrink-0 font-semibold text-slate-900 dark:text-white';
      right.textContent = window.SBDataService.formatUAH(item.total) + ' (' + share + '%)';

      row.appendChild(left);
      row.appendChild(right);
      listEl.appendChild(row);
    });
  }

  function updateCharts(metrics) {
    var colors = getChartColors();
    var expenseItems = [];

    if (appData && appData.categories && Array.isArray(appData.categories.expense)) {
      appData.categories.expense.forEach(function (cat) {
        var total = metrics.expenseByCat[cat.id] || 0;
        if (total > 0) {
          expenseItems.push({ category: cat, total: window.SBDataService.roundMoney(total) });
        }
      });
    }

    expenseItems.sort(function (a, b) { return b.total - a.total; });
    renderCategoryBreakdown(expenseItems, metrics.totalExpense);

    var doughnutCanvas = document.getElementById('expenses-doughnut-chart');
    var doughnutEmpty = document.getElementById('doughnut-empty');

    if (doughnutCanvas && typeof window.Chart === 'function') {
      if (expenseItems.length === 0) {
        doughnutCanvas.classList.add('hidden');
        if (doughnutEmpty) doughnutEmpty.classList.remove('hidden');
        if (doughnutChart) {
          doughnutChart.destroy();
          doughnutChart = null;
        }
      } else {
        doughnutCanvas.classList.remove('hidden');
        if (doughnutEmpty) doughnutEmpty.classList.add('hidden');

        var labels = expenseItems.map(function (i) { return i.category.name; });
        var values = expenseItems.map(function (i) { return i.total; });
        var bgColors = expenseItems.map(function (i) { return i.category.color; });

        if (doughnutChart) {
          doughnutChart.data.labels = labels;
          doughnutChart.data.datasets[0].data = values;
          doughnutChart.data.datasets[0].backgroundColor = bgColors;
          doughnutChart.data.datasets[0].borderColor = colors.surfaceBorder;
          doughnutChart.options.plugins.legend.labels.color = colors.text;
          doughnutChart.update();
        } else {
          doughnutChart = new window.Chart(doughnutCanvas, {
            type: 'doughnut',
            data: {
              labels: labels,
              datasets: [{
                data: values,
                backgroundColor: bgColors,
                borderColor: colors.surfaceBorder,
                borderWidth: 2,
                hoverOffset: 6
              }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '62%',
              plugins: {
                legend: {
                  position: 'bottom',
                  labels: {
                    color: colors.text,
                    boxWidth: 12,
                    padding: 12,
                    font: { family: 'Inter, sans-serif', size: 12 }
                  }
                },
                tooltip: {
                  callbacks: {
                    label: function (ctx) {
                      var val = Number(ctx.raw) || 0;
                      var pct = metrics.totalExpense > 0 ? ((val / metrics.totalExpense) * 100).toFixed(1) : '0.0';
                      return ' ' + ctx.label + ': ' + window.SBDataService.formatUAH(val) + ' (' + pct + '%)';
                    }
                  }
                }
              }
            }
          });
        }
      }
    }

    var barCanvas = document.getElementById('cashflow-bar-chart');
    if (barCanvas && typeof window.Chart === 'function') {
      var barLabels = ['Доходи', 'Потреби', 'Бажання', 'Резерв та залишок'];
      var barValues = [
        metrics.totalIncome,
        window.SBDataService.roundMoney(metrics.buckets.needs),
        window.SBDataService.roundMoney(metrics.buckets.wants),
        metrics.totalReserved
      ];
      var barColors = ['#059669', '#0284c7', '#d97706', '#9333ea'];

      if (barChart) {
        barChart.data.datasets[0].data = barValues;
        barChart.options.scales.x.ticks.color = colors.text;
        barChart.options.scales.y.ticks.color = colors.muted;
        barChart.options.scales.y.grid.color = colors.grid;
        barChart.update();
      } else {
        barChart = new window.Chart(barCanvas, {
          type: 'bar',
          data: {
            labels: barLabels,
            datasets: [{
              label: 'Сума (₴)',
              data: barValues,
              backgroundColor: barColors,
              borderRadius: 8,
              maxBarThickness: 56
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: function (ctx) {
                    return ' ' + window.SBDataService.formatUAH(ctx.raw);
                  }
                }
              }
            },
            scales: {
              x: {
                grid: { display: false },
                ticks: { color: colors.text, font: { family: 'Inter, sans-serif', size: 12 } }
              },
              y: {
                beginAtZero: true,
                grid: { color: colors.grid },
                ticks: {
                  color: colors.muted,
                  callback: function (value) {
                    return window.SBDataService.formatNumber(value) + ' ₴';
                  }
                }
              }
            }
          }
        });
      }
    }
  }

  function getFilteredTransactions() {
    var typeFilter = (document.getElementById('filter-type') || {}).value || 'all';
    var catFilter = (document.getElementById('filter-category') || {}).value || 'all';
    var query = ((document.getElementById('filter-search') || {}).value || '').trim().toLowerCase();
    var sortMode = (document.getElementById('filter-sort') || {}).value || 'date-desc';

    var filtered = transactions.filter(function (tx) {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (catFilter !== 'all' && tx.categoryId !== catFilter) return false;
      if (query) {
        var cat = findCategory(tx.type, tx.categoryId);
        var hay = (tx.title + ' ' + (tx.note || '') + ' ' + cat.name + ' ' + (tx.method || '')).toLowerCase();
        if (hay.indexOf(query) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      if (sortMode === 'date-asc') return String(a.date).localeCompare(String(b.date));
      if (sortMode === 'amount-desc') return (Number(b.amount) || 0) - (Number(a.amount) || 0);
      if (sortMode === 'amount-asc') return (Number(a.amount) || 0) - (Number(b.amount) || 0);
      return String(b.date).localeCompare(String(a.date));
    });

    return filtered;
  }

  function renderTransactionList() {
    var tbody = document.getElementById('transactions-tbody');
    var countBadge = document.getElementById('transactions-count');
    var emptyRow = document.getElementById('transactions-empty');
    if (!tbody) {
      return;
    }

    var list = getFilteredTransactions();
    if (countBadge) {
      countBadge.textContent = String(list.length) + ' із ' + String(transactions.length);
    }

    tbody.textContent = '';

    if (list.length === 0) {
      if (emptyRow) emptyRow.classList.remove('hidden');
      return;
    }
    if (emptyRow) emptyRow.classList.add('hidden');

    list.forEach(function (tx) {
      var cat = findCategory(tx.type, tx.categoryId);
      var tr = document.createElement('tr');
      tr.className = 'border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors';

      // Дата
      var tdDate = document.createElement('td');
      tdDate.className = 'py-3.5 px-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap';
      tdDate.textContent = tx.date;

      // Назва та нотатка (строго через textContent для захисту від XSS)
      var tdTitle = document.createElement('td');
      tdTitle.className = 'py-3.5 px-4 min-w-[180px]';
      var titleP = document.createElement('p');
      titleP.className = 'font-semibold text-sm text-slate-900 dark:text-white';
      titleP.textContent = tx.title;
      tdTitle.appendChild(titleP);
      if (tx.note) {
        var noteP = document.createElement('p');
        noteP.className = 'text-xs text-slate-600 dark:text-slate-400 mt-0.5';
        noteP.textContent = tx.note;
        tdTitle.appendChild(noteP);
      }

      // Категорія та спосіб оплати
      var tdCat = document.createElement('td');
      tdCat.className = 'py-3.5 px-4 whitespace-nowrap';
      var badge = document.createElement('span');
      badge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200';
      var dot = document.createElement('span');
      dot.className = 'w-2 h-2 rounded-full';
      dot.style.backgroundColor = cat.color;
      var catText = document.createElement('span');
      catText.textContent = cat.name;
      badge.appendChild(dot);
      badge.appendChild(catText);
      tdCat.appendChild(badge);

      var methodDiv = document.createElement('div');
      methodDiv.className = 'text-xs text-slate-600 dark:text-slate-400 mt-1';
      methodDiv.textContent = tx.method || 'Картка';
      tdCat.appendChild(methodDiv);

      // Сума
      var tdAmount = document.createElement('td');
      tdAmount.className = 'py-3.5 px-4 text-right font-display font-bold text-sm whitespace-nowrap ' +
        (tx.type === 'income' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400');
      tdAmount.textContent = (tx.type === 'income' ? '+' : '−') + window.SBDataService.formatUAH(tx.amount, tx.amount % 1 !== 0 ? 2 : 0);

      // Дія видалення
      var tdAction = document.createElement('td');
      tdAction.className = 'py-3.5 px-4 text-right';
      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-lg text-slate-600 hover:text-rose-700 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:bg-rose-950/50 transition-colors';
      delBtn.setAttribute('aria-label', 'Видалити операцію: ' + tx.title);
      delBtn.title = 'Видалити операцію';
      var delIcon = document.createElement('i');
      delIcon.className = 'fas fa-trash-can text-sm';
      delIcon.setAttribute('aria-hidden', 'true');
      delBtn.appendChild(delIcon);

      delBtn.addEventListener('click', function () {
        transactions = transactions.filter(function (item) { return item.id !== tx.id; });
        saveTransactions();
        refreshView();
        if (window.SBToast) {
          window.SBToast.show('Операцію видалено.', 'info');
        }
      });

      tdAction.appendChild(delBtn);

      tr.appendChild(tdDate);
      tr.appendChild(tdTitle);
      tr.appendChild(tdCat);
      tr.appendChild(tdAmount);
      tr.appendChild(tdAction);
      tbody.appendChild(tr);
    });
  }

  function refreshView() {
    var metrics = computeMetrics();
    updateKPIAndRule(metrics);
    updateCharts(metrics);
    renderTransactionList();
  }

  function showFormError(msg) {
    var box = document.getElementById('tx-form-error');
    if (box) {
      box.textContent = msg || '';
      box.classList.toggle('hidden', !msg);
    }
  }

  function handleTransactionSubmit(event) {
    event.preventDefault();
    showFormError('');

    var typeEl = document.querySelector('input[name="tx-type"]:checked');
    var titleEl = document.getElementById('tx-title');
    var amountEl = document.getElementById('tx-amount');
    var catEl = document.getElementById('tx-category');
    var dateEl = document.getElementById('tx-date');
    var methodEl = document.getElementById('tx-method');
    var noteEl = document.getElementById('tx-note');

    var txType = typeEl && (typeEl.value === 'income' || typeEl.value === 'expense') ? typeEl.value : 'expense';
    var title = titleEl ? titleEl.value.trim() : '';
    var rawAmount = amountEl ? amountEl.value.trim().replace(',', '.') : '';
    var amount = Number(rawAmount);
    var catId = catEl ? catEl.value : '';
    var dateVal = dateEl ? dateEl.value : todayISO();
    var methodVal = methodEl ? methodEl.value : 'Картка';
    var noteVal = noteEl ? noteEl.value.trim().slice(0, 120) : '';

    if (title.length < 2 || title.length > 80) {
      showFormError('Назва операції має містити від 2 до 80 символів.');
      if (titleEl) titleEl.focus();
      return;
    }

    if (rawAmount === '' || !Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
      showFormError('Сума має бути додатним числом від 0.01 до 100 000 000 ₴ (від’ємні числа, 0 або нечислові значення заборонені).');
      if (amountEl) amountEl.focus();
      return;
    }

    var validCatMap = getCategoryMap(txType);
    if (!validCatMap[catId]) {
      showFormError('Оберіть дійсну категорію для обраного типу операції.');
      if (catEl) catEl.focus();
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
      showFormError('Вкажіть коректну дату у форматі РРРР-ММ-ДД.');
      if (dateEl) dateEl.focus();
      return;
    }

    var newTx = {
      id: 'tx-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      type: txType,
      title: title,
      amount: window.SBDataService.roundMoney(amount),
      categoryId: catId,
      date: dateVal,
      method: methodVal,
      note: noteVal
    };

    transactions.unshift(newTx);
    saveTransactions();
    refreshView();

    if (titleEl) titleEl.value = '';
    if (amountEl) amountEl.value = '';
    if (noteEl) noteEl.value = '';
    if (window.SBToast) {
      window.SBToast.show('Операцію «' + title + '» додано до бюджету.', 'success');
    }
  }

  function exportCSV() {
    var header = ['Дата', 'Тип', 'Категорія', 'Назва', 'Сума (UAH)', 'Спосіб', 'Примітка'];
    var lines = [header.join(';')];

    transactions.forEach(function (tx) {
      var cat = findCategory(tx.type, tx.categoryId);
      var row = [
        tx.date,
        tx.type === 'income' ? 'Дохід' : 'Витрата',
        cat.name,
        tx.title,
        String(tx.amount),
        tx.method || 'Картка',
        tx.note || ''
      ].map(function (cell) {
        return '"' + String(cell).replace(/"/g, '""') + '"';
      });
      lines.push(row.join(';'));
    });

    var csvBlob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(csvBlob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'rozumniy-budget-' + todayISO() + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    if (window.SBToast) {
      window.SBToast.show('Файл CSV успішно завантажено.', 'success');
    }
  }

  function exportJSON() {
    var blob = new Blob([JSON.stringify(transactions, null, 2)], { type: 'application/json;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'rozumniy-budget-' + todayISO() + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    if (window.SBToast) {
      window.SBToast.show('Резервну копію JSON збережено.', 'success');
    }
  }

  function openClearModal() {
    var modal = document.getElementById('confirm-clear-modal');
    if (!modal) return;
    lastModalOpener = document.activeElement;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    var cancelBtn = document.getElementById('modal-clear-cancel');
    if (cancelBtn) cancelBtn.focus();
  }

  function closeClearModal() {
    var modal = document.getElementById('confirm-clear-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    if (lastModalOpener && typeof lastModalOpener.focus === 'function') {
      lastModalOpener.focus();
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('transaction-form');
    if (!form || !window.SBDataService) {
      return;
    }

    var dateEl = document.getElementById('tx-date');
    if (dateEl && !dateEl.value) {
      dateEl.value = todayISO();
    }

    window.SBDataService.loadData().then(function (data) {
      appData = data;
      populateCategorySelects();

      var stored = window.SBDataService.readStorage(STORAGE_KEY, null);
      if (stored.exists && Array.isArray(stored.data)) {
        transactions = stored.data;
      } else {
        transactions = Array.isArray(data.demoTransactions) ? data.demoTransactions.slice() : [];
        saveTransactions();
      }
      refreshView();
    }).catch(function () {
      showFormError('Не вдалося завантажити довідник категорій із data.json. Перевірте локальний або хмарний сервер.');
    });

    document.querySelectorAll('input[name="tx-type"]').forEach(function (radio) {
      radio.addEventListener('change', populateCategorySelects);
    });

    form.addEventListener('submit', handleTransactionSubmit);

    ['filter-type', 'filter-category', 'filter-sort'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('change', renderTransactionList);
    });

    var searchEl = document.getElementById('filter-search');
    if (searchEl) searchEl.addEventListener('input', renderTransactionList);

    var btnCsv = document.getElementById('btn-export-csv');
    if (btnCsv) btnCsv.addEventListener('click', exportCSV);

    var btnJson = document.getElementById('btn-export-json');
    if (btnJson) btnJson.addEventListener('click', exportJSON);

    var btnRestore = document.getElementById('btn-restore-demo');
    if (btnRestore) {
      btnRestore.addEventListener('click', function () {
        if (!appData || !Array.isArray(appData.demoTransactions)) return;
        transactions = appData.demoTransactions.slice();
        saveTransactions();
        refreshView();
        if (window.SBToast) {
          window.SBToast.show('Демонстраційний набір операцій відновлено.', 'info');
        }
      });
    }

    var btnClear = document.getElementById('btn-clear-all');
    if (btnClear) btnClear.addEventListener('click', openClearModal);

    var btnClearCancel = document.getElementById('modal-clear-cancel');
    if (btnClearCancel) btnClearCancel.addEventListener('click', closeClearModal);

    var btnClearConfirm = document.getElementById('modal-clear-confirm');
    if (btnClearConfirm) {
      btnClearConfirm.addEventListener('click', function () {
        transactions = [];
        saveTransactions();
        refreshView();
        closeClearModal();
        if (window.SBToast) {
          window.SBToast.show('Усі операції очищено.', 'info');
        }
      });
    }

    var modal = document.getElementById('confirm-clear-modal');
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeClearModal();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeClearModal();
    });

    window.addEventListener('sb:themechange', function () {
      if (appData) {
        updateCharts(computeMetrics());
      }
    });
  });
})();
