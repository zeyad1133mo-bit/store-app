/* ==========================================================================
   ui.js — small, presentation-only helpers
   --------------------------------------------------------------------------
   This file never talks to the API and never touches store data. It only adds
   UI behaviour that CSS cannot do on its own:

     1. Light / dark theme switch (remembers the choice).
     2. Admin tabs (Products / Suppliers / Sales).
     3. A tiny "pop" animation on the cart badge when its number changes.

   All business logic stays in api.js, cart.js, app.js and admin.js.
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- 1. Theme switch ------------------------------------------- */

  var root = document.documentElement;
  var STORAGE_KEY = 'lumen-theme';
  var systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  var themeButtons = Array.prototype.slice.call(
    document.querySelectorAll('#theme-toggle')
  );

  function effectiveTheme() {
    if (root.dataset.theme === 'light' || root.dataset.theme === 'dark') {
      return root.dataset.theme;
    }
    return systemTheme.matches ? 'dark' : 'light';
  }

  function syncThemeButtons() {
    var isDark = effectiveTheme() === 'dark';
    themeButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
      button.setAttribute('aria-label',
        isDark ? 'Switch to light theme' : 'Switch to dark theme');
      button.setAttribute('title',
        isDark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }

  themeButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
      root.dataset.theme = next;

      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (error) {
        /* storage unavailable — the choice simply won't persist */
      }

      syncThemeButtons();
    });
  });

  /* If the user has no explicit choice, follow the OS live. */
  if (typeof systemTheme.addEventListener === 'function') {
    systemTheme.addEventListener('change', syncThemeButtons);
  }

  syncThemeButtons();

  /* ---------- 2. Admin tabs --------------------------------------------- */

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.admin-tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.admin-panel'));

  function activateTab(name) {
    tabs.forEach(function (tab) {
      var active = tab.dataset.tab === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + name;
    });
  }

  if (tabs.length) {
    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        activateTab(tab.dataset.tab);
      });

      tab.addEventListener('keydown', function (event) {
        var next = null;

        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;

        if (next === null) return;
        event.preventDefault();
        tabs[next].focus();
        activateTab(tabs[next].dataset.tab);
      });
    });

    var initial = tabs.filter(function (tab) {
      return tab.getAttribute('aria-selected') === 'true';
    })[0] || tabs[0];

    activateTab(initial.dataset.tab);
  }

  /* ---------- 3. Cart badge pop ----------------------------------------- */

  var badge = document.getElementById('cart-count');

  if (badge) {
    var pop = function () {
      badge.classList.remove('is-pop');
      /* Force a reflow so the animation restarts on every change. */
      void badge.offsetWidth;
      badge.classList.add('is-pop');
    };

    if (typeof MutationObserver === 'function') {
      new MutationObserver(pop).observe(badge, {
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['hidden']
      });
    }

    badge.addEventListener('animationend', function () {
      badge.classList.remove('is-pop');
    });
  }
})();
