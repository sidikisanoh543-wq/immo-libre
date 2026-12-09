/* Installation de l'application : enregistrement du service worker et bouton « Installer l'application ». */
window.IMMO = window.IMMO || {};

(function (IMMO) {
  'use strict';

  const button = document.getElementById('installer-application');
  const instructions = document.getElementById('instructions-installation');
  let promptEvent = null;

  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;

  const isIos = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent)
    || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

  function showInstructions() {
    instructions.textContent = isIos()
      ? "Sur iPhone : appuyez sur le bouton Partager de Safari, puis sur « Sur l'écran d'accueil »."
      : "Ouvrez le menu du navigateur puis choisissez « Installer l'application » (Chrome, Edge) ou « Ajouter à l'écran d'accueil » (Safari).";
    instructions.hidden = false;
  }

  if (button && instructions) {
    if (isStandalone()) {
      button.hidden = true;
    } else {
      window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        promptEvent = event;
        instructions.hidden = true;
      });

      window.addEventListener('appinstalled', () => {
        promptEvent = null;
        button.hidden = true;
        instructions.hidden = true;
        IMMO.toast("Application installée. Vous la retrouverez sur votre écran d'accueil.", 'success');
      });

      button.addEventListener('click', async () => {
        if (!promptEvent) {
          showInstructions();
          return;
        }
        const event = promptEvent;
        promptEvent = null;
        event.prompt();
        const choice = await event.userChoice;
        if (choice && choice.outcome === 'accepted') {
          IMMO.toast('Installation en cours…', 'success');
        } else {
          IMMO.toast("Installation annulée. Le bouton reste disponible plus tard.");
        }
      });
    }
  }

  // L'installation n'est possible qu'en HTTPS ou sur un hôte local.
  const secure = window.location.protocol === 'https:'
    || window.location.hostname === 'localhost'
    || window.location.hostname === '127.0.0.1';
  if (secure && 'serviceWorker' in window.navigator) {
    window.addEventListener('load', () => {
      // Un échec d'enregistrement ne doit pas empêcher l'application de fonctionner.
      window.navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
})(window.IMMO);
