'use strict';
(function attachAreaNameNormalization(root) {
  function normalizeMimitName(value) {
    let key = String(value || '')
      .toLowerCase()
      .replace(/^\s*(?:(?:area|stazione)\s+(?:di\s+)?servizio|area\s+di\s+rifornimento|stazione\s+di\s+rifornimento)\s*/i, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/[^a-z0-9]/g, '');
    // Alias circoscritti e condivisi tra app e importatore.
    key = key.replace(/^snicola(?=est|ovest)/, 'sannicola')
      .replace(/^montediquiesa/, 'montequiesa');
    return key;
  }
  const api = Object.freeze({ normalizeMimitName });
  root.GPLAreaNormalization = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
