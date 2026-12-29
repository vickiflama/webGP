/* ============================================================================
   REGLAS DE VENTA · Gran Prix Mayorista
   ----------------------------------------------------------------------------
   Acá está TODO lo que decide cómo se vende cada producto (por unidad, sixpack,
   caja) y qué descuento lleva. Los precios salen de data/productos.json (lista 3,
   precio por bulto) y se calculan en el navegador.

   Si hay que cambiar una regla (qué cerveza es fourpack, qué producto no lleva
   descuento, qué categoría tiene 10% cada día) se cambia en la parte
   "1. CONFIGURACIÓN". Lo que está después de "NO TOCAR" es el código que usa esas
   reglas.
   ========================================================================== */
(function (global) {
  'use strict';

  /* ==========================================================================
     1. CONFIGURACIÓN  (esto es lo que se puede editar)
     ========================================================================== */
  const CONFIG = {

    // Producto común: se vende por unidad, con este mínimo.
    minimoUnidades: 3,

    // Descuento por CAJA CERRADA (el bulto entero). Los dos son % y no se acumulan
    // con el descuento que el producto ya trae de Chess.
    descuentoCaja: 5,        // cualquier día
    descuentoCajaDia: 10,    // el día que le toca a su categoría (ver "calendario")

    // El día de la semana se toma en esta zona horaria, esté donde esté el cliente.
    zonaHoraria: 'America/Argentina/Buenos_Aires',

    // APERITIVOS (whisky, licores, fernet, gin...): solo por unidad y SIN mínimo.
    // La caja entera tiene su descuento igual que el resto.
    aperitivos: {
      rubros: ['BEBIDAS BLANCAS Y LICORES', 'APERITIVOS', 'FERNET Y APERITIVOS'],
      ids: [5257, 3122, 1618, 1616, 1622, 1615]   // estuches de whisky y gin
    },

    // OTROS PRODUCTOS QUE SE VENDEN POR UNIDAD Y SIN MÍNIMO (igual que los aperitivos).
    // Cada línea es una regla; el producto tiene que cumplir TODO lo que diga la línea
    // (nombre, cc, id, rubro, familia, retornable). Lo que no figura acá lleva el
    // mínimo de arriba (por ejemplo bazar).
    sinMinimo: [
      { rubro: 'ALIMENTOS PARA MASCOTAS' },             // alimentos para animales
      { rubro: 'ESTUCHES' },                            // estuches de vinos y espumantes
      { familia: 'VINOS', nombre: 'ESTUCHE' },          // estuches que están en otro rubro
      { familia: 'CHAMPAGNES', nombre: 'ESTUCHE' }
      // { id: 12345 },                                 // ← así se agrega un producto puntual
    ],

    // CERVEZAS: se venden por sixpack (6) o fourpack (4). Los cajones retornables
    // (1 litro, 340cc) se venden por cajón entero.
    cerveza: {
      packPorDefecto: 6,                           // latas y botellas de hasta 600cc
      packGrande: { desdeCC: 600, unidades: 4 },   // latones de 710cc: fourpack
      packPorId: {                                 // casos puntuales: id del producto → unidades
        7045: 4                                    // Corona Cero 330cc viene x 4
      }
    },

    // SIN DESCUENTO por caja cerrada. Cada línea es una regla; el producto tiene que
    // cumplir TODO lo que diga la línea. Se puede usar: nombre (parte del nombre),
    // cc (volumen), id, rubro, familia, retornable (true o false).
    sinDescuentoCaja: [
      { nombre: 'BRANCA' },                           // Fernet Branca (y Branca Mundial)
      { nombre: 'CORONA', cc: 330 },                  // Corona 330cc, con y sin alcohol
      { retornable: true },                           // cajones retornables (cerveza y gaseosas)
      { rubro: 'ALIMENTOS PARA MASCOTAS' }            // alimentos para animales
      // { id: 12345 },                               // ← así se agrega un producto puntual
    ],

    // CALENDARIO: qué categorías llevan 10% cada día (caja cerrada).
    // Un producto entra en el día si su rubro o su familia están en las listas
    // (los nombres son los del catálogo). El resto de los días lleva el descuentoCaja.
    calendario: {
      lunes: {
        titulo: 'Limpieza, Higiene y Papelería',
        familias: ['HIGIENE', 'PAPELERIA']
      },
      martes: {
        titulo: 'Latas y conservas, Arroz y Pastas',
        rubros: ['CONSERVAS Y COMESTIBLES', 'ARROZ', 'PASTAS SECAS']
      },
      miercoles: {
        titulo: 'Yerbas, Bazar y Galletas dulces y saladas',
        rubros: ['YERBAS', 'BAZAR', 'GALLETAS']
      },
      jueves: {
        titulo: 'Vinos, Espumantes y Aperitivos',
        familias: ['VINOS', 'CHAMPAGNES'],
        rubros: ['SIDRAS Y ANANA FIZZ'],
        aperitivos: true                           // suma todos los aperitivos de arriba
      },
      viernes: {
        titulo: 'Aguas, Aguas saborizadas y Gaseosas',
        rubros: ['AGUA', 'AGUA SABORIZADA', 'GASEOSAS']
      },
      sabado: {
        titulo: 'Snacks, Latas de cervezas y Cervezas x 330cc',
        rubros: ['SNACKS SALUDABLES'],
        cervezaCC: [473, 269, 275, 710, 330]       // cervezas que entran (por volumen); los cajones retornables no
      }
    }
  };

  /* ==========================================================================
     NO TOCAR · de acá para abajo es el código que usa las reglas de arriba
     ========================================================================== */

  const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const DIAS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DIAS_TXT = {
    domingo: 'DOMINGO', lunes: 'LUNES', martes: 'MARTES', miercoles: 'MIÉRCOLES',
    jueves: 'JUEVES', viernes: 'VIERNES', sabado: 'SÁBADO'
  };

  /* ---------- utilidades ---------- */

  // Redondea a 2 decimales (mitad hacia arriba, como un redondeo de caja).
  function redondear(x) {
    return Math.round(x * 100 + 1e-6) / 100;
  }

  function mayus(s) {
    return String(s == null ? '' : s).toUpperCase();
  }

  function enteroPositivo(n) {
    const v = Math.floor(Number(n));
    return v >= 1 ? v : 1;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmt(n) {
    return Number(n).toLocaleString('es-AR', {
      style: 'currency', currency: 'ARS', minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }

  function fmtNum(n) {
    return Number(n).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  // Volumen en cc que figura en el nombre: "24 * 473 CC" → 473, "12*1LT" → 1000.
  function volumenCC(nombre) {
    const n = mayus(nombre);
    let m = n.match(/(\d+)\s*CC\b/);
    if (m) return parseInt(m[1], 10);
    m = n.match(/(\d+)\s*LTS?\b/);
    if (m) return parseInt(m[1], 10) * 1000;
    return null;
  }

  /* ---------- el día ---------- */

  let fechaFija = null;      // solo para probar otro día (ver setFecha)
  let formateador = null;

  // Para probar: ReglasVenta.setFecha('2026-12-30T12:00:00-03:00') y ReglasVenta.setFecha(null) para volver a hoy.
  function setFecha(f) {
    fechaFija = f ? new Date(f) : null;
  }

  function diaDe(fecha) {
    let f = fecha || fechaFija || new Date();
    if (!(f instanceof Date)) f = new Date(f);
    try {
      if (!formateador) {
        formateador = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: CONFIG.zonaHoraria });
      }
      const i = DIAS_EN.indexOf(formateador.format(f));
      if (i >= 0) return DIAS[i];
    } catch (e) { /* si el navegador no soporta zona horaria, usa la hora del dispositivo */ }
    return DIAS[f.getDay()];
  }

  /* ---------- clasificación de productos ---------- */

  function esCerveza(p) {
    return p.familia === 'CERVEZAS';
  }

  // Retornable: lo marca el catálogo (sync) o, por las dudas, el nombre termina con la palabra RET.
  function esRetornable(p) {
    return Boolean(p.retornable) || /(^|[^A-Z0-9])RET([^A-Z0-9]|$)/.test(mayus(p.nombre));
  }

  function esAperitivo(p) {
    const a = CONFIG.aperitivos;
    return a.rubros.indexOf(p.rubro) !== -1 || a.ids.indexOf(Number(p.id)) !== -1;
  }

  function coincideRegla(p, r) {
    if (r.id == null && !r.nombre && r.cc == null && !r.rubro && !r.familia && r.retornable == null) return false;
    if (r.id != null && Number(r.id) !== Number(p.id)) return false;
    if (r.nombre && mayus(p.nombre).indexOf(mayus(r.nombre)) === -1) return false;
    if (r.cc != null && volumenCC(p.nombre) !== Number(r.cc)) return false;
    if (r.rubro && p.rubro !== r.rubro) return false;
    if (r.familia && p.familia !== r.familia) return false;
    if (r.retornable != null && esRetornable(p) !== !!r.retornable) return false;
    return true;
  }

  // Se vende por unidad y SIN mínimo: los aperitivos y lo que figure en CONFIG.sinMinimo.
  function esSinMinimo(p) {
    if (esAperitivo(p)) return true;
    const reglas = CONFIG.sinMinimo || [];
    for (let i = 0; i < reglas.length; i++) {
      if (coincideRegla(p, reglas[i])) return true;
    }
    return false;
  }

  function categoriaDelDia(p, dia) {
    const d = CONFIG.calendario[dia];
    if (!d) return false;
    if (d.ids && d.ids.indexOf(Number(p.id)) !== -1) return true;
    if (d.rubros && d.rubros.indexOf(p.rubro) !== -1) return true;
    if (d.familias && d.familias.indexOf(p.familia) !== -1) return true;
    if (d.aperitivos && esAperitivo(p)) return true;
    if (d.cervezaCC && esCerveza(p) && !esRetornable(p)) {
      const cc = volumenCC(p.nombre);
      if (cc && d.cervezaCC.indexOf(cc) !== -1) return true;
    }
    return false;
  }

  // Qué descuento lleva la CAJA CERRADA de este producto en este día.
  // motivo: 'dia' (10%), 'general' (5%), 'chess' (ya trae descuento), 'exento' (sin descuento por regla)
  function descuentoCaja(p, dia) {
    if ((Number(p.descuento) || 0) > 0) return { pct: 0, motivo: 'chess' };
    for (let i = 0; i < CONFIG.sinDescuentoCaja.length; i++) {
      if (coincideRegla(p, CONFIG.sinDescuentoCaja[i])) return { pct: 0, motivo: 'exento' };
    }
    if (categoriaDelDia(p, dia)) return { pct: CONFIG.descuentoCajaDia, motivo: 'dia' };
    return { pct: CONFIG.descuentoCaja, motivo: 'general' };
  }

  function nombrePack(n) {
    return n === 6 ? 'Sixpack' : (n === 4 ? 'Fourpack' : 'Pack');
  }

  // Cuántas unidades tiene el pack de una cerveza (siempre entra justo en el bulto).
  function unidadesPack(p, bulto) {
    if (bulto <= 1) return 1;
    const c = CONFIG.cerveza;
    let n = c.packPorId[p.id];
    if (!n) {
      const cc = volumenCC(p.nombre);
      n = (cc && cc >= c.packGrande.desdeCC) ? c.packGrande.unidades : c.packPorDefecto;
    }
    if (bulto % n !== 0) {
      const alternativas = [6, 4, 3, 2];
      n = bulto;
      for (let i = 0; i < alternativas.length; i++) {
        if (bulto % alternativas[i] === 0) { n = alternativas[i]; break; }
      }
    }
    return Math.min(n, bulto);
  }

  /* ---------- formas de compra de un producto ---------- */

  // Devuelve la lista de formas de compra ("modos") de un producto, la primera es la que se muestra al entrar.
  // Cada modo: { clave, unidades, minimo, etiqueta, detalle, nombreLinea, cerrada, pct, motivoPct,
  //              precio, precioLista, precioUnitario, motivoSinPct }
  function modosDe(p, fecha) {
    const dia = diaDe(fecha);
    const bulto = enteroPositivo(p.unidadesBulto);
    const lista = Number(p.precio) || 0;
    const d = descuentoCaja(p, dia);

    function modo(clave, unidades, minimo, etiqueta, detalle, nombreLinea, cerrada) {
      let precio;
      let precioLista = null;
      let pct = 0;
      let motivoPct = null;
      if (cerrada) {
        if (d.pct > 0) {
          pct = d.pct;
          motivoPct = d.motivo;
          precio = redondear(lista * (100 - pct) / 100);
          precioLista = redondear(lista);
        } else {
          precio = redondear(lista);
        }
      } else {
        precio = redondear(lista * unidades / bulto);
      }
      return {
        clave: clave,
        unidades: unidades,
        minimo: minimo,
        etiqueta: etiqueta,
        detalle: detalle,
        nombreLinea: nombreLinea,
        cerrada: cerrada,
        pct: pct,
        motivoPct: motivoPct,
        motivoSinPct: (cerrada && pct === 0) ? d.motivo : null,
        precio: precio,
        precioLista: precioLista,
        precioUnitario: redondear(precio / unidades)
      };
    }

    const modos = [];

    if (esRetornable(p)) {
      // Cajón retornable: se vende cerrado.
      modos.push(modo('caja', bulto, 1, 'Cajón x ' + bulto,
        'Cajón retornable x ' + bulto + ' u.', 'Cajón (' + bulto + ' u.)', true));
    } else if (esCerveza(p)) {
      const n = unidadesPack(p, bulto);
      const nom = nombrePack(n);
      if (n >= bulto) {
        // El pack es el bulto cerrado.
        modos.push(modo('caja', bulto, 1, nom + ' x ' + bulto,
          nom + ' x ' + bulto + ' u. (cerrado)', nom + ' (' + bulto + ' u.)', true));
      } else {
        modos.push(modo('pack', n, 1, nom + ' x ' + n,
          nom + ' x ' + n + ' u.', nom + ' (' + n + ' u.)', false));
        if (d.pct > 0) {
          modos.push(modo('caja', bulto, 1, 'Caja x ' + bulto,
            'Caja cerrada x ' + bulto + ' u.', 'Caja (' + bulto + ' u.)', true));
        }
      }
    } else {
      const minimo = esSinMinimo(p) ? 1 : CONFIG.minimoUnidades;
      modos.push(modo('unidad', 1, minimo, 'Unidad',
        'Por unidad' + (minimo > 1 ? ' · mínimo ' + minimo : ''), 'Unidad', false));
      // La caja solo se ofrece aparte si lleva descuento (sin descuento da lo mismo que comprar esas unidades).
      if (bulto > 1 && d.pct > 0) {
        modos.push(modo('caja', bulto, 1, 'Caja x ' + bulto,
          'Caja cerrada x ' + bulto + ' u.', 'Caja (' + bulto + ' u.)', true));
      }
    }
    return modos;
  }

  function precioBase(p, fecha) {
    return modosDe(p, fecha)[0].precio;
  }

  // Aviso que se muestra en la tarjeta solo cuando el producto ya trae un descuento
  // de Chess (no se acumula con el de la caja). Los productos exentos (Fernet Branca,
  // Corona 330cc, retornables, alimentos para animales) no muestran ningún aviso:
  // simplemente no tienen descuento.
  function notaCaja(p, modos) {
    if (enteroPositivo(p.unidadesBulto) <= 1) return '';
    const hayCajaConDescuento = modos.some(function (m) { return m.cerrada && m.pct > 0; });
    if (hayCajaConDescuento) return '';
    const m = modos.find(function (x) { return x.cerrada; });
    const motivo = m ? m.motivoSinPct : descuentoCaja(p, diaDe()).motivo;
    if (motivo === 'chess') return 'Ya tiene descuento: no se acumula';
    return '';
  }

  /* ---------- carrito ---------- */

  function leerCarrito() {
    try {
      const c = JSON.parse(global.localStorage.getItem('carritoGP') || '[]');
      return Array.isArray(c) ? c : [];
    } catch (e) {
      return [];
    }
  }

  function guardarCarrito(c) {
    try { global.localStorage.setItem('carritoGP', JSON.stringify(c)); } catch (e) { /* sin almacenamiento */ }
  }

  // Línea de carrito para un producto en una forma de compra.
  function lineaDe(p, m, cantidad) {
    const sufijo = m.nombreLinea + (m.pct > 0 ? ' · ' + m.pct + '% OFF' : '');
    return {
      id: p.id,
      nombre: p.nombre + ' · ' + sufijo,     // así lo ven también el panel, el pedido y el admin
      nombreBase: p.nombre,
      modo: m.clave,
      modoTexto: m.nombreLinea,              // "Caja (24 u.)" (el % OFF se agrega aparte, ver pct)
      unidades: m.unidades,
      minimo: m.minimo,
      precio: m.precio,                       // precio de UNA cantidad (una unidad, un pack o una caja)
      precioLista: m.precioLista,             // sin descuento por caja (null si no tiene)
      pct: m.pct,
      cantidad: Math.max(m.minimo, parseInt(cantidad, 10) || m.minimo)
    };
  }

  function agregar(p, m, cantidad) {
    const carrito = leerCarrito();
    const nueva = lineaDe(p, m, cantidad);
    const existe = carrito.find(function (l) {
      return l.id === nueva.id && l.modo === nueva.modo && l.unidades === nueva.unidades;
    });
    if (existe) {
      nueva.cantidad = (parseInt(existe.cantidad, 10) || 0) + nueva.cantidad;
      Object.assign(existe, nueva);
    } else {
      carrito.push(nueva);
    }
    agruparCajas(carrito, [p]);
    guardarCarrito(carrito);
    if (typeof global.actualizarPanelCarrito === 'function') global.actualizarPanelCarrito();
    return nueva;
  }

  // Si en una línea "por unidad" hay una o más cajas completas y la caja tiene descuento,
  // esas unidades pasan solas a caja cerrada (13 de una caja x12 = 1 caja con descuento + 1 unidad).
  // Devuelve cuántas líneas se tocaron.
  function agruparCajas(lineas, productos, fecha) {
    const porId = {};
    (productos || []).forEach(function (p) { porId[p.id] = p; });
    let cambios = 0;
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i];
      if (l.modo !== 'unidad') continue;
      const p = porId[l.id];
      if (!p) continue;
      const bulto = enteroPositivo(p.unidadesBulto);
      const cant = parseInt(l.cantidad, 10) || 0;
      if (bulto <= 1 || cant < bulto) continue;
      const modos = modosDe(p, fecha);
      const caja = modos.find(function (x) { return x.clave === 'caja' && x.cerrada && x.pct > 0 && x.unidades === bulto; });
      if (!caja) continue;
      const cajas = Math.floor(cant / bulto);
      const resto = cant - cajas * bulto;
      const existe = lineas.find(function (x) { return x !== l && x.id === l.id && x.modo === 'caja' && x.unidades === bulto; });
      if (existe) {
        existe.cantidad = (parseInt(existe.cantidad, 10) || 0) + cajas;
        Object.assign(existe, lineaDe(p, caja, existe.cantidad));
      } else {
        lineas.splice(i, 0, lineaDe(p, caja, cajas));
        i++;
      }
      if (resto > 0) {
        l.cantidad = resto;
        if (resto < l.minimo) { l.minimo = 1; l.resto = true; }   // el mínimo ya se cumplió con la caja
      } else {
        lineas.splice(i, 1);
        i--;
      }
      cambios++;
    }
    return cambios;
  }

  // Vuelve a calcular el precio de cada línea con las reglas de HOY.
  // También pasa al formato nuevo las líneas viejas (cuando todo se compraba por bulto).
  // Devuelve cuántas líneas cambiaron de precio.
  function repreciar(lineas, productos, fecha) {
    const porId = {};
    const porNombre = {};
    (productos || []).forEach(function (p) { porId[p.id] = p; porNombre[p.nombre] = p; });

    let cambios = 0;
    lineas.forEach(function (l) {
      let p = l.id ? porId[l.id] : null;
      if (!p) {
        p = porNombre[l.nombreBase || l.nombre] || null;
        if (p && !l.id) l.id = p.id;
      }
      if (!p) return;

      const modos = modosDe(p, fecha);
      let m = null;
      let cantidad = parseInt(l.cantidad, 10) || 1;

      if (l.modo) {
        m = modos.find(function (x) { return x.clave === l.modo && x.unidades === l.unidades; }) || null;
        if (!m) {
          // Esa forma de compra ya no existe hoy (por ejemplo la caja dejó de tener descuento):
          // se pasa a la forma base, con las mismas unidades.
          m = modos[0];
          cantidad = Math.ceil(cantidad * (Number(l.unidades) || 1) / m.unidades);
        }
      } else {
        // Línea vieja: la cantidad estaba en bultos cerrados.
        m = modos.find(function (x) { return x.cerrada; }) || null;
        if (!m) {
          m = modos[0];
          cantidad = cantidad * enteroPositivo(p.unidadesBulto) / m.unidades;
        }
      }

      const nueva = lineaDe(p, m, cantidad);
      if (l.resto && m.clave === 'unidad') { nueva.cantidad = cantidad; nueva.minimo = 1; nueva.resto = true; }
      const cambioPrecio = !l.modo || l.precio !== nueva.precio || l.pct !== nueva.pct;
      const igual = !cambioPrecio && l.nombre === nueva.nombre && l.cantidad === nueva.cantidad &&
        l.minimo === nueva.minimo && l.precioLista === nueva.precioLista && !!l.resto === !!nueva.resto;
      if (!igual) Object.assign(l, nueva);
      if (cambioPrecio) cambios++;
    });

    // Si quedaron dos líneas iguales (mismo producto y misma forma de compra), se juntan en una.
    const vistas = {};
    for (let i = 0; i < lineas.length; i++) {
      const l = lineas[i];
      if (!l.modo) continue;
      const clave = l.id + '|' + l.modo + '|' + l.unidades;
      if (vistas[clave] === undefined) {
        vistas[clave] = i;
      } else {
        lineas[vistas[clave]].cantidad += parseInt(l.cantidad, 10) || 0;
        lineas.splice(i, 1);
        i--;
      }
    }
    cambios += agruparCajas(lineas, productos, fecha);
    return cambios;
  }

  // Cuánto se ahorra el cliente por comprar cajas cerradas.
  function ahorro(lineas) {
    let total = 0;
    lineas.forEach(function (l) {
      if (l.precioLista && l.precioLista > l.precio) total += (l.precioLista - l.precio) * l.cantidad;
    });
    return redondear(total);
  }

  /* ---------- pantalla: tarjetas ---------- */

  const registro = {};      // id → producto, de las tarjetas que están en pantalla
  let diaPintado = null;

  function imagenHtml(p, clase) {
    return '<img src="https://webgp-imagenes-worker.vickiflama1.workers.dev/' + esc(p.id) + '.png"' +
      ' onerror="this.onerror=null; this.src=\'https://placehold.co/180x180/f5f5f5/fe6902?text=' +
      encodeURIComponent(p.rubro || p.familia || 'GP') + '\'"' +
      ' alt="' + esc(p.nombre) + '" class="' + clase + '">';
  }

  function cantidadHtml(m, cant) {
    const deshabilitado = (cant <= m.minimo && m.minimo > 1);
    return '<div class="cantidad-wrap">' +
      '<button type="button" data-rv="menos" aria-label="Menos"' + (deshabilitado ? ' class="dis"' : '') + '>−</button>' +
      '<span class="rv-cant">' + cant + '</span>' +
      '<button type="button" data-rv="mas" aria-label="Más">+</button>' +
      '</div>';
  }

  function subtituloHtml(m) {
    return esc(m.unidades > 1 ? m.detalle + ' · ' + fmt(m.precioUnitario) + ' c/u' : m.detalle);
  }

  function interiorGrid(p, modos, sel, cant) {
    const m = modos[sel];
    let badge = '';
    if (m.pct > 0) {
      badge = '<div class="badge-oferta">' + m.pct + '%<br>OFF</div>';
    } else if ((Number(p.descuento) || 0) > 0) {
      badge = '<div class="badge-oferta">' + Math.round(p.descuento) + '%<br>OFF</div>';
    }

    let pastillas = '';
    if (modos.length > 1) {
      pastillas = '<div class="modo-venta" role="group" aria-label="Forma de compra">' +
        modos.map(function (x, i) {
          const extra = x.pct > 0 ? ' <em>' + x.pct + '% OFF' + (x.motivoPct === 'dia' ? ' HOY' : '') + '</em>' : '';
          return '<button type="button" class="modo-btn' + (i === sel ? ' activo' : '') + '"' +
            ' data-rv="modo" data-modo="' + x.clave + '" aria-pressed="' + (i === sel) + '">' +
            esc(x.etiqueta) + extra + '</button>';
        }).join('') + '</div>';
    }

    const nota = notaCaja(p, modos);

    return badge +
      imagenHtml(p, 'producto-img') +
      '<p class="producto-nombre">' + esc(p.nombre) + '</p>' +
      '<p class="producto-precio">' + fmt(m.precio) +
        (m.precioLista ? ' <s class="precio-lista">' + fmt(m.precioLista) + '</s>' : '') + '</p>' +
      '<p class="producto-bulto">' + subtituloHtml(m) + '</p>' +
      pastillas +
      (nota ? '<p class="nota-pie">' + esc(nota) + '</p>' : '') +
      '<div class="producto-acciones">' + cantidadHtml(m, cant) +
        '<button type="button" class="btn-comprar" data-rv="comprar">COMPRAR</button></div>';
  }

  function interiorMini(p, modos, sel, cant) {
    const m = modos[sel];
    return imagenHtml(p, 'mv-img') +
      '<p class="mv-nombre">' + esc(p.nombre) + '</p>' +
      '<p class="mv-precio">' + fmt(m.precio) + '</p>' +
      '<p class="mv-sub">' + subtituloHtml(m) + '</p>' +
      '<div class="mv-acciones">' + cantidadHtml(m, cant) +
        '<button type="button" class="btn-comprar" data-rv="comprar">COMPRAR</button></div>';
  }

  function interior(p, modos, sel, cant, variante) {
    return variante === 'mini' ? interiorMini(p, modos, sel, cant) : interiorGrid(p, modos, sel, cant);
  }

  // HTML de una tarjeta de producto. variante: 'grid' (catálogo y ofertas) o 'mini' (slider del inicio).
  function htmlCard(p, opciones) {
    const variante = (opciones && opciones.variante) || 'grid';
    registro[p.id] = p;
    const modos = modosDe(p);
    const clase = variante === 'mini' ? 'mv-card' : 'producto-card';
    return '<div class="' + clase + ' rv-card" data-rv-id="' + esc(p.id) + '" data-rv-modo="' + modos[0].clave +
      '" data-rv-var="' + variante + '" data-familia="' + esc(p.rubro || p.familia || '') + '">' +
      interior(p, modos, 0, modos[0].minimo, variante) + '</div>';
  }

  function indiceModo(modos, clave) {
    for (let i = 0; i < modos.length; i++) if (modos[i].clave === clave) return i;
    return 0;
  }

  function pintar(root, p, idx, cant) {
    const modos = modosDe(p);
    idx = Math.min(Math.max(0, idx), modos.length - 1);
    const m = modos[idx];
    cant = Math.max(m.minimo, cant);
    const img = root.querySelector('img');
    root.innerHTML = interior(p, modos, idx, cant, root.getAttribute('data-rv-var') || 'grid');
    const nueva = root.querySelector('img');
    if (img && nueva) nueva.parentNode.replaceChild(img, nueva);   // no vuelve a cargar la foto
    root.setAttribute('data-rv-modo', m.clave);
  }

  function repintar(root) {
    const p = registro[root.getAttribute('data-rv-id')];
    if (!p) return;
    const modos = modosDe(p);
    const idx = indiceModo(modos, root.getAttribute('data-rv-modo'));
    const span = root.querySelector('.rv-cant');
    pintar(root, p, idx, span ? parseInt(span.textContent, 10) || 1 : 1);
  }

  function alHacerClick(e) {
    const el = e.target && e.target.closest ? e.target.closest('[data-rv]') : null;
    if (!el) return;
    const root = el.closest('.rv-card');
    if (!root) return;
    const p = registro[root.getAttribute('data-rv-id')];
    if (!p) return;

    const modos = modosDe(p);
    const idx = indiceModo(modos, root.getAttribute('data-rv-modo'));
    const m = modos[idx];
    const span = root.querySelector('.rv-cant');
    const cant = Math.max(m.minimo, span ? parseInt(span.textContent, 10) || m.minimo : m.minimo);
    const accion = el.getAttribute('data-rv');

    if (accion === 'modo') {
      const nuevo = indiceModo(modos, el.getAttribute('data-modo'));
      pintar(root, p, nuevo, modos[nuevo].minimo);
    } else if (accion === 'mas') {
      pintar(root, p, idx, cant + 1);
    } else if (accion === 'menos') {
      pintar(root, p, idx, cant - 1);
    } else if (accion === 'comprar') {
      agregar(p, m, cant);
      if (root.getAttribute('data-rv-var') === 'mini') {
        const panel = document.getElementById('carrito-panel');
        if (panel) panel.classList.add('activo');
      }
      el.textContent = '✓ Agregado';
      el.style.background = '#3DB549';
      setTimeout(function () {
        el.textContent = 'COMPRAR';
        el.style.background = '';
      }, 1500);
    }
  }

  /* ---------- pantalla: cartel del día ---------- */

  function htmlBanner(fecha) {
    const dia = diaDe(fecha);
    const cal = CONFIG.calendario[dia];
    const g = CONFIG.descuentoCaja;
    const x = CONFIG.descuentoCajaDia;
    if (cal) {
      return '<b>HOY ' + DIAS_TXT[dia] + ':</b> <span class="b10">' + x + '% OFF</span> en cajas cerradas de<br><b class="rubros">' +
        esc(cal.titulo) + '</b><br><span class="resto">Las demás cajas cerradas: <b>' + g +
        '% OFF</b><br>No acumulable con otras promociones</span>';
    }
    return '<b>HOY ' + DIAS_TXT[dia] + ':</b> <span class="b10">' + g + '% OFF</span> en todas las cajas cerradas' +
      '<br><span class="resto">No acumulable con otras promociones</span>';
  }

  function pintarBanner() {
    const el = document.getElementById('banner-dia');
    if (!el) return;
    el.innerHTML = htmlBanner();
    diaPintado = diaDe();
  }

  // Si la pestaña queda abierta y cambia el día, se actualizan el cartel y los precios.
  function alVolverALaPestania() {
    if (document.visibilityState !== 'visible') return;
    if (diaPintado === null || diaDe() === diaPintado) return;
    pintarBanner();
    document.querySelectorAll('.rv-card').forEach(repintar);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', alHacerClick);
    document.addEventListener('visibilitychange', alVolverALaPestania);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', pintarBanner);
    } else {
      pintarBanner();
    }
  }

  /* ---------- lo que usan las demás páginas ---------- */

  const ReglasVenta = {
    CONFIG: CONFIG,
    diaDe: diaDe,
    setFecha: setFecha,
    modosDe: modosDe,
    precioBase: precioBase,
    descuentoCaja: descuentoCaja,
    esAperitivo: esAperitivo,
    esSinMinimo: esSinMinimo,
    esCerveza: esCerveza,
    esRetornable: esRetornable,
    unidadesPack: unidadesPack,
    volumenCC: volumenCC,
    lineaDe: lineaDe,
    agregar: agregar,
    repreciar: repreciar,
    agruparCajas: agruparCajas,
    ahorro: ahorro,
    leerCarrito: leerCarrito,
    guardarCarrito: guardarCarrito,
    htmlCard: htmlCard,
    htmlBanner: htmlBanner,
    pintarBanner: pintarBanner,
    fmt: fmt,
    fmtNum: fmtNum,
    redondear: redondear
  };

  global.ReglasVenta = ReglasVenta;
  if (typeof module !== 'undefined' && module.exports) module.exports = ReglasVenta;

})(typeof window !== 'undefined' ? window : globalThis);
