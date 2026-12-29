// Cartel de bienvenida: se muestra una sola vez por navegador, la primera vez que entran al inicio.
(function () {
  var CLAVE = 'gpBienvenidaVista';
  var el = document.getElementById('bienvenida');
  if (!el) return;

  try { if (localStorage.getItem(CLAVE)) return; } catch (e) { /* sin almacenamiento: se muestra igual */ }

  var previo = document.activeElement;

  function cerrar() {
    el.hidden = true;
    document.body.style.overflow = '';
    document.removeEventListener('keydown', alTeclear);
    try { localStorage.setItem(CLAVE, '1'); } catch (e) { /* nada */ }
    if (previo && previo.focus) previo.focus();
  }

  function alTeclear(e) {
    if (e.key === 'Escape') cerrar();
  }

  el.hidden = false;
  document.body.style.overflow = 'hidden';
  document.addEventListener('keydown', alTeclear);
  var caja = el.querySelector('.bienvenida-caja');
  if (caja) caja.focus();   // el foco entra al cartel sin marcar ningún botón

  // Toca afuera de la caja, o un botón: se cierra y no vuelve a salir.
  el.addEventListener('click', function (e) {
    if (e.target === el || e.target.closest('[data-cerrar-bienvenida]')) cerrar();
  });
})();
