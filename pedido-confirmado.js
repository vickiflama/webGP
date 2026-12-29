// pedido-confirmado.js
const pedido = JSON.parse(localStorage.getItem('ultimoPedido') || '{}');

// Número de pedido
document.getElementById('conf-nro-pedido').textContent =
    localStorage.getItem('ultimoPedidoNro') || '-';

// Productos
const confProductos = document.getElementById('conf-productos');
if (pedido.productos) {
    confProductos.innerHTML = pedido.productos.map(p => `
        <div class="resumen-item">
            <span>${p.nombre} x${p.cantidad}</span>
            <span>$${(p.precio * p.cantidad).toLocaleString('es-AR')}</span>
        </div>
    `).join('');
}

// Envases
const confEnvasesSeccion = document.getElementById('conf-envases-seccion');
const confEnvasesMonto = document.getElementById('conf-envases-monto');
if (pedido.costoEnvases && pedido.costoEnvases > 0) {
    confEnvasesSeccion.style.display = 'block';
    confEnvasesMonto.textContent = `+$${pedido.costoEnvases.toLocaleString('es-AR')}`;
}

// Total
document.getElementById('conf-total').textContent = `$${(pedido.total || 0).toLocaleString('es-AR')}`;

// Reemplazo
document.getElementById('conf-reemplazo').textContent = pedido.reemplazo || '-';

// Pago
document.getElementById('conf-pago').textContent =
    (pedido.pago || '-');

// Envío
if (pedido.tipoEnvio === 'retiro') {
    document.getElementById('conf-envio').textContent =
        'Retiro en Bv. Lovatto N° 1313, Reconquista, Santa Fe.';
} else if (pedido.direccion) {
    const d = pedido.direccion;
    document.getElementById('conf-envio').innerHTML = `
        ${d.calle} ${d.numero}${d.piso ? ', Piso ' + d.piso : ''}${d.depto ? ' Dpto ' + d.depto : ''}<br>
        ${d.localidad}, ${d.provincia} (CP: ${d.cp})<br>
        Tel: ${d.telefono}<br>
        Turno: ${pedido.turno}
    `;
}

// PDF
function descargarPDF() {
    window.open('pedido-pdf.html', '_blank');
}

// ==================== ENVIAR EL PEDIDO POR WHATSAPP ====================
const WSP_NUMERO = '5493482395855';   // PRUEBA (Vicky). Gran Prix: 5493482315842
const WSP_MAX = 3500;                  // largo máximo del mensaje (WhatsApp corta los muy largos)

function wspPlata(n) {
    return '$' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function wspModo(p) {
    if (!p.modoTexto) return '';
    return p.modoTexto + (p.pct > 0 ? ' · ' + p.pct + '% OFF' : '');
}

function wspMensaje() {
    const nro = localStorage.getItem('ultimoPedidoNro') || '';
    const cliente = localStorage.getItem('usuarioNombre') || '';
    const productos = pedido.productos || [];

    const cabecera = [
        '*Pedido' + (nro ? ' N° ' + nro : '') + ' · Gran Prix Mayorista*',
        cliente ? 'Cliente: ' + cliente : '',
        pedido.clienteDni ? 'DNI/CUIT: ' + pedido.clienteDni : '',
        '',
        '*Productos*'
    ].filter(function (x, i) { return (i !== 1 && i !== 2) || x; });

    const pie = [''];
    if (pedido.costoEnvases > 0) pie.push('Envases retornables: +' + wspPlata(pedido.costoEnvases));
    pie.push('*Total: ' + wspPlata(pedido.total) + '*');
    pie.push('');
    if (pedido.tipoEnvio === 'retiro') {
        pie.push('Entrega: retiro en Bv. Lovatto N° 1313');
    } else if (pedido.direccion) {
        const d = pedido.direccion;
        pie.push('Entrega: envío a ' + d.calle + ' ' + d.numero + (d.piso ? ', piso ' + d.piso : '') + (d.depto ? ' dpto ' + d.depto : '') + ', ' + d.localidad);
        if (pedido.turno) pie.push('Turno: ' + pedido.turno);
        if (d.telefono) pie.push('Tel: ' + d.telefono);
    }
    pie.push('Pago: ' + (pedido.pago || '-'));
    pie.push('Si falta algo: ' + (pedido.reemplazo || '-'));

    function lineas(compacto) {
        return productos.map(function (p) {
            const modo = compacto ? '' : (wspModo(p) ? ' (' + wspModo(p) + ')' : '');
            return '• ' + p.cantidad + ' x ' + (p.nombreBase || p.nombre) + modo + ' – ' + wspPlata(p.precio * p.cantidad);
        });
    }

    let cuerpo = lineas(false);
    let texto = cabecera.concat(cuerpo, pie).join('\n');
    if (texto.length > WSP_MAX) {
        cuerpo = lineas(true);
        texto = cabecera.concat(cuerpo, pie).join('\n');
    }
    if (texto.length > WSP_MAX) {
        const fijo = cabecera.concat(pie).join('\n').length + 80;
        const entran = [];
        let largo = fijo;
        for (let i = 0; i < cuerpo.length; i++) {
            if (largo + cuerpo[i].length + 1 > WSP_MAX) break;
            entran.push(cuerpo[i]);
            largo += cuerpo[i].length + 1;
        }
        entran.push('… y ' + (cuerpo.length - entran.length) + ' productos más (están en el pedido de la web)');
        texto = cabecera.concat(entran, pie).join('\n');
    }
    return texto;
}

(function enviarPorWhatsApp() {
    const boton = document.getElementById('btn-wsp-pedido');
    if (!boton || !pedido.productos || !pedido.productos.length) return;

    const url = 'https://wa.me/' + WSP_NUMERO + '?text=' + encodeURIComponent(wspMensaje());
    boton.href = url;

    // Se abre solo una vez por pedido (si vuelven atrás, no los manda de nuevo): queda el botón.
    const clave = 'wspAbierto_' + (localStorage.getItem('ultimoPedidoNro') || 'ultimo');
    let yaAbierto = false;
    try { yaAbierto = !!sessionStorage.getItem(clave); } catch (e) { /* nada */ }
    if (yaAbierto) return;

    const aviso = document.getElementById('wsp-aviso');
    if (aviso) aviso.innerHTML = '<b>Último paso:</b> en unos segundos se abre WhatsApp con tu pedido. Tocá "Enviar" para que lo preparemos.';
    setTimeout(function () {
        try { sessionStorage.setItem(clave, '1'); } catch (e) { /* nada */ }
        window.location.href = url;
    }, 3000);
})();
