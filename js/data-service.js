(function () {
  'use strict';

  var cachedPromise = null;

  function loadData() {
    if (!cachedPromise) {
      cachedPromise = fetch('./data.json', { cache: 'no-cache' }).then(function (response) {
        if (!response.ok) {
          throw new Error('Помилка завантаження data.json: HTTP ' + response.status);
        }
        return response.json();
      }).catch(function (err) {
        cachedPromise = null;
        throw err;
      });
    }
    return cachedPromise;
  }

  function formatUAH(value, decimals) {
    var safeNum = Number.isFinite(Number(value)) ? Number(value) : 0;
    var digits = typeof decimals === 'number' ? decimals : 0;
    var formatted = new Intl.NumberFormat('uk-UA', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(safeNum);
    return formatted + ' ₴';
  }

  function formatNumber(value, decimals) {
    var safeNum = Number.isFinite(Number(value)) ? Number(value) : 0;
    var digits = typeof decimals === 'number' ? decimals : 0;
    return new Intl.NumberFormat('uk-UA', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(safeNum);
  }

  function readStorage(key, fallbackValue) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) {
        return { exists: false, data: fallbackValue };
      }
      return { exists: true, data: JSON.parse(raw) };
    } catch (e) {
      return { exists: false, data: fallbackValue };
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function roundMoney(num) {
    return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
  }

  window.SBDataService = {
    loadData: loadData,
    formatUAH: formatUAH,
    formatNumber: formatNumber,
    readStorage: readStorage,
    writeStorage: writeStorage,
    roundMoney: roundMoney
  };
})();
