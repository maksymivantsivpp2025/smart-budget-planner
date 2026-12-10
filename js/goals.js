(function () {
  'use strict';

  var SAVED_GOALS_KEY = 'sb_saved_goals_v1';
  var MAX_MONTHS = 600;
  var UKR_MONTHS = [
    'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
    'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'
  ];

  var calcMode = 'time'; // 'time' або 'payment'
  var growthChart = null;
  var savedGoals = [];
  var lastCalculatedSnapshot = null;

  function formatFutureDate(monthsAhead) {
    var now = new Date();
    var target = new Date(now.getFullYear(), now.getMonth() + monthsAhead, 1);
    return UKR_MONTHS[target.getMonth()] + ' ' + target.getFullYear();
  }

  function formatDurationLabel(totalMonths) {
    if (totalMonths <= 0) return '0 міс. (вже досягнуто)';
    var years = Math.floor(totalMonths / 12);
    var rem = totalMonths % 12;
    var parts = [];
    if (years > 0) {
      parts.push(years + (years === 1 ? ' рік' : (years < 5 ? ' роки' : ' років')));
    }
    if (rem > 0) {
      parts.push(rem + ' міс.');
    }
    return parts.join(' ');
  }

  function showGoalError(msg) {
    var box = document.getElementById('goal-calc-error');
    if (box) {
      box.textContent = msg || '';
      box.classList.toggle('hidden', !msg);
    }
  }

  function showGoalNotice(msg) {
    var box = document.getElementById('goal-calc-notice');
    if (box) {
      box.textContent = msg || '';
      box.classList.toggle('hidden', !msg);
    }
  }

  function getChartColors() {
    var isDark = document.documentElement.classList.contains('dark');
    return {
      text: isDark ? '#e2e8f0' : '#1e293b',
      muted: isDark ? '#94a3b8' : '#475569',
      grid: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(15, 23, 42, 0.08)'
    };
  }

  function readNumericInput(id) {
    var el = document.getElementById(id);
    if (!el) return NaN;
    var raw = el.value.trim().replace(',', '.');
    if (raw === '') return NaN;
    return Number(raw);
  }

  function setMode(nextMode) {
    calcMode = nextMode === 'payment' ? 'payment' : 'time';
    var timeBtn = document.getElementById('mode-time-btn');
    var payBtn = document.getElementById('mode-payment-btn');
    var monthlyGroup = document.getElementById('group-monthly-contribution');
    var monthsGroup = document.getElementById('group-desired-months');

    var activeClasses = ['bg-emerald-700', 'text-white', 'dark:bg-emerald-500', 'dark:text-slate-950'];
    var inactiveClasses = ['bg-slate-100', 'text-slate-700', 'dark:bg-slate-800', 'dark:text-slate-200'];

    if (timeBtn && payBtn) {
      var isTime = calcMode === 'time';
      timeBtn.setAttribute('aria-pressed', String(isTime));
      payBtn.setAttribute('aria-pressed', String(!isTime));

      activeClasses.forEach(function (c) {
        timeBtn.classList.toggle(c, isTime);
        payBtn.classList.toggle(c, !isTime);
      });
      inactiveClasses.forEach(function (c) {
        timeBtn.classList.toggle(c, !isTime);
        payBtn.classList.toggle(c, isTime);
      });
    }

    if (monthlyGroup) monthlyGroup.classList.toggle('hidden', calcMode !== 'time');
    if (monthsGroup) monthsGroup.classList.toggle('hidden', calcMode !== 'payment');

    calculateGoal();
  }

  function simulateMonths(initial, monthlyPmt, monthlyRate, target, maxSteps) {
    var labels = ['Старт'];
    var balanceSeries = [window.SBDataService.roundMoney(initial)];
    var contribSeries = [window.SBDataService.roundMoney(initial)];
    var targetSeries = [window.SBDataService.roundMoney(target)];
    var milestones = [];

    var balance = initial;
    var contributed = initial;
    var month = 0;

    while (month < maxSteps) {
      month += 1;
      var interest = balance * monthlyRate;
      balance = balance + interest + monthlyPmt;
      contributed = contributed + monthlyPmt;

      labels.push('Міс. ' + month);
      balanceSeries.push(window.SBDataService.roundMoney(balance));
      contribSeries.push(window.SBDataService.roundMoney(contributed));
      targetSeries.push(window.SBDataService.roundMoney(target));

      if (month <= 6 || month % 6 === 0 || balance >= target || month === maxSteps) {
        milestones.push({
          month: month,
          contributed: window.SBDataService.roundMoney(contributed),
          interestEarned: window.SBDataService.roundMoney(balance - contributed),
          balance: window.SBDataService.roundMoney(balance)
        });
      }

      if (calcMode === 'time' && balance >= target) {
        break;
      }
    }

    return {
      months: month,
      finalBalance: window.SBDataService.roundMoney(balance),
      totalContributed: window.SBDataService.roundMoney(contributed),
      totalInterest: window.SBDataService.roundMoney(balance - contributed),
      labels: labels,
      balanceSeries: balanceSeries,
      contribSeries: contribSeries,
      targetSeries: targetSeries,
      milestones: milestones
    };
  }

  function updateGoalChart(sim) {
    var canvas = document.getElementById('goal-growth-chart');
    if (!canvas || typeof window.Chart !== 'function') return;

    var colors = getChartColors();
    var datasets = [
      {
        label: 'Капітал зі складним відсотком (₴)',
        data: sim.balanceSeries,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.14)',
        fill: true,
        tension: 0.28,
        borderWidth: 2.5,
        pointRadius: sim.labels.length > 36 ? 0 : 2.5
      },
      {
        label: 'Власні внески (₴)',
        data: sim.contribSeries,
        borderColor: '#0284c7',
        backgroundColor: 'transparent',
        borderDash: [5, 4],
        tension: 0.15,
        borderWidth: 2,
        pointRadius: 0
      },
      {
        label: 'Цільова планка (₴)',
        data: sim.targetSeries,
        borderColor: '#d97706',
        backgroundColor: 'transparent',
        borderDash: [2, 3],
        tension: 0,
        borderWidth: 1.75,
        pointRadius: 0
      }
    ];

    if (growthChart) {
      growthChart.data.labels = sim.labels;
      growthChart.data.datasets = datasets;
      growthChart.options.plugins.legend.labels.color = colors.text;
      growthChart.options.scales.x.ticks.color = colors.muted;
      growthChart.options.scales.y.ticks.color = colors.muted;
      growthChart.options.scales.y.grid.color = colors.grid;
      growthChart.update();
    } else {
      growthChart = new window.Chart(canvas, {
        type: 'line',
        data: { labels: sim.labels, datasets: datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: colors.text, boxWidth: 14, padding: 14 }
            },
            tooltip: {
              callbacks: {
                label: function (ctx) {
                  return ' ' + ctx.dataset.label + ': ' + window.SBDataService.formatUAH(ctx.raw);
                }
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: colors.muted, maxTicksLimit: 10 }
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

  function renderScheduleTable(milestones) {
    var tbody = document.getElementById('goal-schedule-body');
    if (!tbody) return;
    tbody.textContent = '';

    var fmt = window.SBDataService.formatUAH;
    milestones.slice(0, 18).forEach(function (row) {
      var tr = document.createElement('tr');
      tr.className = 'border-b border-slate-100 dark:border-slate-800';

      var tdM = document.createElement('td');
      tdM.className = 'py-2.5 px-3 text-sm font-medium text-slate-700 dark:text-slate-300';
      tdM.textContent = row.month + ' міс. (' + formatFutureDate(row.month) + ')';

      var tdC = document.createElement('td');
      tdC.className = 'py-2.5 px-3 text-sm text-right text-slate-800 dark:text-slate-200';
      tdC.textContent = fmt(row.contributed);

      var tdI = document.createElement('td');
      tdI.className = 'py-2.5 px-3 text-sm text-right text-emerald-700 dark:text-emerald-400 font-medium';
      tdI.textContent = '+' + fmt(row.interestEarned);

      var tdB = document.createElement('td');
      tdB.className = 'py-2.5 px-3 text-sm text-right font-display font-bold text-slate-900 dark:text-white';
      tdB.textContent = fmt(row.balance);

      tr.appendChild(tdM);
      tr.appendChild(tdC);
      tr.appendChild(tdI);
      tr.appendChild(tdB);
      tbody.appendChild(tr);
    });
  }

  function clearResultCards() {
    ['res-primary-value', 'res-primary-sub', 'res-total-contrib', 'res-total-interest', 'res-real-value'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = '—';
    });
    lastCalculatedSnapshot = null;
  }

  function calculateGoal() {
    showGoalError('');
    showGoalNotice('');

    var titleEl = document.getElementById('goal-title');
    var title = titleEl ? titleEl.value.trim() : 'Фінансова мета';
    var target = readNumericInput('goal-target');
    var initial = readNumericInput('goal-initial');
    var monthly = readNumericInput('goal-monthly');
    var desiredMonths = readNumericInput('goal-months');
    var annualRate = readNumericInput('goal-rate');
    var inflationRate = readNumericInput('goal-inflation');
    var applyTax = Boolean((document.getElementById('goal-tax') || {}).checked);

    if (!Number.isFinite(target) || target <= 0 || target > 1000000000) {
      showGoalError('Цільова сума має бути додатним числом від 1 до 1 000 000 000 ₴.');
      clearResultCards();
      return;
    }

    if (!Number.isFinite(initial) || initial < 0 || initial > 1000000000) {
      showGoalError('Початковий капітал не може бути від’ємним або перевищувати 1 000 000 000 ₴.');
      clearResultCards();
      return;
    }

    if (!Number.isFinite(annualRate) || annualRate < 0 || annualRate > 50) {
      showGoalError('Річна ставка має бути в межах від 0% до 50%.');
      clearResultCards();
      return;
    }

    if (!Number.isFinite(inflationRate) || inflationRate < 0 || inflationRate > 50) {
      showGoalError('Рівень інфляції має бути в межах від 0% до 50%.');
      clearResultCards();
      return;
    }

    var netAnnualRate = applyTax ? annualRate * 0.77 : annualRate;
    var monthlyRate = netAnnualRate / 12 / 100;
    var fmt = window.SBDataService.formatUAH;

    // Edge Case 1: Початковий капітал уже покриває або перевищує ціль
    if (initial >= target) {
      showGoalNotice('Вітаємо! Наявного початкового капіталу вже достатньо для досягнення цієї мети (0 міс., додаткові внески не потрібні).');
      var instantSim = {
        months: 0,
        finalBalance: initial,
        totalContributed: initial,
        totalInterest: 0,
        labels: ['Старт', 'Мета досягнута'],
        balanceSeries: [initial, initial],
        contribSeries: [initial, initial],
        targetSeries: [target, target],
        milestones: [{ month: 0, contributed: initial, interestEarned: 0, balance: initial }]
      };
      document.getElementById('res-primary-label').textContent = calcMode === 'time' ? 'Необхідний термін' : 'Потрібний щомісячний внесок';
      document.getElementById('res-primary-value').textContent = calcMode === 'time' ? '0 місяців' : '0 ₴ / міс.';
      document.getElementById('res-primary-sub').textContent = 'Ціль покрито стартовим капіталом';
      document.getElementById('res-total-contrib').textContent = fmt(initial);
      document.getElementById('res-total-interest').textContent = fmt(0);
      document.getElementById('res-real-value').textContent = fmt(initial);
      updateGoalChart(instantSim);
      renderScheduleTable(instantSim.milestones);
      lastCalculatedSnapshot = {
        title: title || 'Фінансова мета',
        targetAmount: target,
        initialSavings: initial,
        monthlyContribution: 0,
        months: 0,
        netRate: netAnnualRate
      };
      return;
    }

    var sim = null;
    var usedMonthly = 0;

    if (calcMode === 'time') {
      if (!Number.isFinite(monthly) || monthly < 0 || monthly > 100000000) {
        showGoalError('Щомісячний внесок має бути числом від 0 до 100 000 000 ₴.');
        clearResultCards();
        return;
      }

      // Edge Case 2: Захист від нескінченного циклу при 0 внесках та 0% ставці
      if (monthly === 0 && monthlyRate === 0) {
        showGoalError('За нульового щомісячного внеску та ставки 0% накопичення цільової суми неможливе. Збільште внесок або річну ставку.');
        clearResultCards();
        return;
      }

      sim = simulateMonths(initial, monthly, monthlyRate, target, MAX_MONTHS);
      usedMonthly = monthly;

      if (sim.finalBalance < target) {
        showGoalNotice('За поточних параметрів досягнення мети перевищує ' + MAX_MONTHS + ' місяців (50 років). Графік обмежено горизонтом 50 років — рекомендуємо збільшити щомісячний внесок.');
      }

      document.getElementById('res-primary-label').textContent = 'Орієнтовний термін досягнення';
      document.getElementById('res-primary-value').textContent = formatDurationLabel(sim.months);
      document.getElementById('res-primary-sub').textContent =
        sim.finalBalance >= target
          ? 'Прогнозна дата: ' + formatFutureDate(sim.months)
          : 'За 600 міс. накопичиться ' + fmt(sim.finalBalance);
    } else {
      if (!Number.isFinite(desiredMonths) || !Number.isInteger(desiredMonths) || desiredMonths < 1 || desiredMonths > 360) {
        showGoalError('Бажаний термін має бути цілим числом від 1 до 360 місяців.');
        clearResultCards();
        return;
      }

      var requiredPmt = 0;
      if (monthlyRate === 0) {
        requiredPmt = (target - initial) / desiredMonths;
      } else {
        var factor = Math.pow(1 + monthlyRate, desiredMonths);
        var compoundedInitial = initial * factor;
        if (compoundedInitial >= target) {
          requiredPmt = 0;
          showGoalNotice('Складний відсоток на початковий капітал самостійно перевищить мету за обраний термін (додатковий внесок = 0 ₴).');
        } else {
          requiredPmt = ((target - compoundedInitial) * monthlyRate) / (factor - 1);
        }
      }

      usedMonthly = window.SBDataService.roundMoney(Math.max(0, requiredPmt));
      sim = simulateMonths(initial, usedMonthly, monthlyRate, target, desiredMonths);

      document.getElementById('res-primary-label').textContent = 'Необхідний щомісячний внесок';
      document.getElementById('res-primary-value').textContent = fmt(usedMonthly) + ' / міс.';
      document.getElementById('res-primary-sub').textContent =
        'За ' + formatDurationLabel(desiredMonths) + ' (до ' + formatFutureDate(desiredMonths) + ')';
    }

    var yearsFraction = sim.months / 12;
    var realValue = inflationRate > 0
      ? sim.finalBalance / Math.pow(1 + inflationRate / 100, yearsFraction)
      : sim.finalBalance;

    document.getElementById('res-total-contrib').textContent = fmt(sim.totalContributed);
    document.getElementById('res-total-interest').textContent = '+' + fmt(sim.totalInterest) + (applyTax ? ' (після 23% податку)' : ' (без податку)');
    document.getElementById('res-real-value').textContent = fmt(realValue);

    updateGoalChart(sim);
    renderScheduleTable(sim.milestones);

    lastCalculatedSnapshot = {
      id: 'goal-' + Date.now(),
      title: (title && title.length >= 2) ? title.slice(0, 80) : 'Фінансова мета',
      targetAmount: window.SBDataService.roundMoney(target),
      initialSavings: window.SBDataService.roundMoney(initial),
      monthlyContribution: usedMonthly,
      months: sim.months,
      netRate: window.SBDataService.roundMoney(netAnnualRate)
    };
  }

  function renderSavedGoals() {
    var container = document.getElementById('saved-goals-list');
    if (!container) return;
    container.textContent = '';

    if (savedGoals.length === 0) {
      var empty = document.createElement('p');
      empty.className = 'text-sm text-slate-600 dark:text-slate-300';
      empty.textContent = 'Ви ще не зберегли жодної цілі. Розрахуйте план вище та натисніть «Зберегти ціль у мій план».';
      container.appendChild(empty);
      return;
    }

    var fmt = window.SBDataService.formatUAH;
    savedGoals.forEach(function (goal) {
      var pct = goal.targetAmount > 0 ? Math.min(100, Math.round((goal.initialSavings / goal.targetAmount) * 100)) : 100;
      var card = document.createElement('article');
      card.className = 'rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-3';

      var top = document.createElement('div');
      top.className = 'flex items-start justify-between gap-3';

      var title = document.createElement('h3');
      title.className = 'font-display font-bold text-base text-slate-900 dark:text-white';
      title.textContent = goal.title;

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-rose-700 dark:text-slate-300 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors';
      delBtn.setAttribute('aria-label', 'Видалити ціль: ' + goal.title);
      var icon = document.createElement('i');
      icon.className = 'fas fa-trash-can text-sm';
      icon.setAttribute('aria-hidden', 'true');
      delBtn.appendChild(icon);
      delBtn.addEventListener('click', function () {
        savedGoals = savedGoals.filter(function (g) { return g.id !== goal.id; });
        window.SBDataService.writeStorage(SAVED_GOALS_KEY, savedGoals);
        renderSavedGoals();
        if (window.SBToast) window.SBToast.show('Ціль видалено зі списку.', 'info');
      });

      top.appendChild(title);
      top.appendChild(delBtn);

      var meta = document.createElement('p');
      meta.className = 'text-xs text-slate-600 dark:text-slate-300';
      meta.textContent = 'Мета: ' + fmt(goal.targetAmount) + ' • Внесок: ' + fmt(goal.monthlyContribution) + '/міс. • Термін: ' + formatDurationLabel(goal.months);

      var barWrap = document.createElement('div');
      var barLabelRow = document.createElement('div');
      barLabelRow.className = 'flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300 mb-1';
      var s1 = document.createElement('span');
      s1.textContent = 'Стартовий прогрес (' + fmt(goal.initialSavings) + ')';
      var s2 = document.createElement('span');
      s2.textContent = pct + '%';
      barLabelRow.appendChild(s1);
      barLabelRow.appendChild(s2);

      var track = document.createElement('div');
      track.className = 'w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden';
      var fill = document.createElement('div');
      fill.className = 'h-full rounded-full bg-emerald-600 dark:bg-emerald-400';
      fill.style.width = pct + '%';
      track.appendChild(fill);

      barWrap.appendChild(barLabelRow);
      barWrap.appendChild(track);

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(barWrap);
      container.appendChild(card);
    });
  }

  function applyPreset(preset) {
    document.getElementById('goal-title').value = preset.title;
    document.getElementById('goal-target').value = preset.targetAmount;
    document.getElementById('goal-initial').value = preset.initialSavings;
    document.getElementById('goal-monthly').value = preset.monthlyContribution;
    document.getElementById('goal-months').value = preset.months;
    document.getElementById('goal-rate').value = preset.annualRate;
    document.getElementById('goal-inflation').value = preset.inflationRate;
    document.getElementById('goal-tax').checked = Boolean(preset.applyTax);
    calculateGoal();
  }

  function renderPresets(presets) {
    var box = document.getElementById('goal-presets-container');
    if (!box) return;
    box.textContent = '';

    presets.forEach(function (preset) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-emerald-500 dark:hover:border-emerald-400 transition shadow-soft-card dark:shadow-none min-h-[48px]';

      var badge = document.createElement('span');
      badge.className = 'inline-block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1';
      badge.textContent = preset.badge;

      var title = document.createElement('p');
      title.className = 'font-display font-bold text-sm text-slate-900 dark:text-white';
      title.textContent = preset.title;

      var sub = document.createElement('p');
      sub.className = 'text-xs text-slate-600 dark:text-slate-300 mt-1';
      sub.textContent = 'Мета: ' + window.SBDataService.formatUAH(preset.targetAmount);

      btn.appendChild(badge);
      btn.appendChild(title);
      btn.appendChild(sub);

      btn.addEventListener('click', function () {
        applyPreset(preset);
        if (window.SBToast) {
          window.SBToast.show('Підставлено шаблон «' + preset.title + '».', 'info');
        }
      });
      box.appendChild(btn);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('goal-calculator-form');
    if (!form || !window.SBDataService) {
      return;
    }

    var storedGoals = window.SBDataService.readStorage(SAVED_GOALS_KEY, []);
    savedGoals = Array.isArray(storedGoals.data) ? storedGoals.data : [];
    renderSavedGoals();

    window.SBDataService.loadData().then(function (data) {
      if (data && Array.isArray(data.goalPresets)) {
        renderPresets(data.goalPresets);
      }
      calculateGoal();
    }).catch(function () {
      calculateGoal();
    });

    var timeBtn = document.getElementById('mode-time-btn');
    var payBtn = document.getElementById('mode-payment-btn');
    if (timeBtn) timeBtn.addEventListener('click', function () { setMode('time'); });
    if (payBtn) payBtn.addEventListener('click', function () { setMode('payment'); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      calculateGoal();
    });

    ['goal-title', 'goal-target', 'goal-initial', 'goal-monthly', 'goal-months', 'goal-rate', 'goal-inflation', 'goal-tax'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', calculateGoal);
        el.addEventListener('change', calculateGoal);
      }
    });

    var saveBtn = document.getElementById('save-goal-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', function () {
        if (!lastCalculatedSnapshot) {
          if (window.SBToast) {
            window.SBToast.show('Спочатку введіть коректні параметри розрахунку.', 'error');
          }
          return;
        }
        savedGoals.unshift(lastCalculatedSnapshot);
        window.SBDataService.writeStorage(SAVED_GOALS_KEY, savedGoals);
        renderSavedGoals();
        if (window.SBToast) {
          window.SBToast.show('Ціль «' + lastCalculatedSnapshot.title + '» збережено.', 'success');
        }
      });
    }

    window.addEventListener('sb:themechange', function () {
      calculateGoal();
    });
  });
})();
