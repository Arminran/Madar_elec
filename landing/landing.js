/* Madar Elec · landing page controller and native shell hooks */
(function () {
  'use strict';

  var landing = document.getElementById('landing');
  if (!landing) return;

  var appHeader = document.querySelector('body > header');
  var appMain = document.querySelector('body > main');
  var HOME_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.8 12 3.8l8.5 7"/><path d="M5.7 9.5V20h4.2v-5.4h4.2V20h4.2V9.5"/></svg>';

  function setAppInert(on) {
    [appHeader, appMain].forEach(function (el) {
      if (!el) return;
      el.inert = !!on;
      if (on) el.setAttribute('aria-hidden', 'true');
      else el.removeAttribute('aria-hidden');
    });
  }

  function showLanding() {
    landing.hidden = false;
    document.body.classList.add('lp-open');
    setAppInert(true);
    landing.scrollTop = 0;
    window.scrollTo(0, 0);
    var cta = landing.querySelector('[data-lp-primary]');
    if (cta) {
      try { cta.focus({ preventScroll: true }); } catch (e) { cta.focus(); }
    }
  }

  function enterApp(mode) {
    landing.hidden = true;
    document.body.classList.remove('lp-open');
    setAppInert(false);
    window.scrollTo(0, 0);

    var goLab = mode === 'lab';
    try {
      if (typeof switchTab === 'function') switchTab(!goLab);
    } catch (e) {
      if (window.console && console.error) console.error('switchTab failed', e);
    }
    if (goLab) {
      // The simulator sets its own scroll target when the lab tab is shown.
      window.scrollTo(0, 0);
    }
    var target = document.getElementById(goLab ? 'labBtn' : 'study');
    if (target) {
      try { target.focus({ preventScroll: true }); } catch (e2) { target.focus(); }
    }
  }

  // Called by the Android shell when the hardware/gesture back button is pressed.
  window.madarBack = function () {
    if (!landing.hidden) return 'exit';
    var openDialog = document.querySelector('dialog[open]');
    if (openDialog) {
      try { openDialog.close(); } catch (e) { openDialog.removeAttribute('open'); }
      return 'handled';
    }
    var extras = ['bk10', 'atlas12'].filter(function (id) {
      var el = document.getElementById(id);
      return el && !el.hidden;
    });
    if (extras.length) {
      try { if (typeof switchTab === 'function') switchTab(true); } catch (e) { /* noop */ }
      window.scrollTo(0, 0);
      return 'handled';
    }
    showLanding();
    return 'handled';
  };

  window.enterApp = enterApp;
  window.showLanding = showLanding;

  // A compact "home" control in the original app header returns to the landing page.
  if (appHeader) {
    var headerRow = appHeader.querySelector(':scope > div') || appHeader;
    if (!document.getElementById('lpHomeBtn')) {
      var home = document.createElement('button');
      home.type = 'button';
      home.id = 'lpHomeBtn';
      home.title = 'بازگشت به صفحهٔ اصلی';
      home.setAttribute('aria-label', 'بازگشت به صفحهٔ اصلی درس');
      home.innerHTML = HOME_ICON;
      home.addEventListener('click', function (ev) {
        ev.preventDefault();
        showLanding();
      });
      headerRow.appendChild(home);
    }
  }

  // Initial state comes from the markup (body.lp-open + inert header/main).
  landing.hidden = false;
  setAppInert(true);
})();
