// Starts fetching the opening film before the app itself, so both are ready together.
window.startFilm = function () {
  var line = navigator.connection;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || (line && (line.saveData || /2g/.test(line.effectiveType)))) return null;
  var film = document.createElement('video');
  film.muted = film.defaultMuted = film.loop = film.playsInline = film.disablePictureInPicture = true;
  film.setAttribute('playsinline', '');
  film.setAttribute('aria-hidden', 'true');
  film.tabIndex = -1;
  film.preload = 'auto';
  film.className = 'film';
  film.src = '/video/hero' + (matchMedia('(max-width: 700px)').matches ? '-tall' : '') + '.mp4?3';
  film.load();
  return film;
};
if (location.pathname === '/' && /^(#home|#how)?$/.test(location.hash)) window.film = window.startFilm();
