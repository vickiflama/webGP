const https = require('https');
const fs = require('fs');
const path = require('path');

const BASE = 'alimentosdelnea.chesserp.com';
const USUARIO = process.env.CHESS_USUARIO;
const PASSWORD = process.env.CHESS_PASSWORD;
const ID_DEPOSITO = 2;
const FAMILIAS_EXCLUIDAS = new Set([
  'CONGELADOS.',
  'ENVASE',
  'VARIOS',
  'OTROS.',
  'FINANCIERO',
  'MATERIAL POP', 
]);

// IDs de productos específicos que no deben aparecer
const PRODUCTOS_EXCLUIDOS = new Set([
  900,   // SOMBRILLA + BASE
  905,   // PALLET MADERA BLANCA
  9000,  // RECARGO FINANCIERO
  2776,
  61679,
  10105,
  1070,
  4206,
  2731,
  10107,
  10108,
  2730,
  11071, 2781 

]);

const ENVASES_IDS = new Set([2776, 11071, 2781]);

// ==================== CORRECCIONES DE NOMBRES ====================
const CORRECCIONES_NOMBRES = {
  'COC': 'COCINERO',
  'AC': 'ACEITE',
  'AC.':'ACEITE',
  'TRAD': 'TRADICIONAL',
  'GIR': 'GIRASOL',
  'GIRA': 'GIRASOL',
  'EV': 'EXTRA VIRGEN',
  'E/VIRG.': 'EXTRA VIRGEN',
  'LIQ': 'LIQUIDO',
  'PVO':'POLVO',
  'COND.': 'CONDIMENTO',
  'COND':'CONDIMENTO',
  'BCA': 'BLANCA',
  'PAQ': 'PAQUETE',
  'ALC': 'ALCOHOL',
  'BILAM':'BILAMINADO',
  'BALS': 'BALSAMICO',
'CR':'CREMA',
'PAST':'PASTA',
'ZAP': 'ZAPALLO',
'ROM': 'ROMERO',
'CHOC.': 'CHOCOLATE',
'CHOCO': 'CHOCOLATE',
'HAMB': 'HAMBURGUESA',
'AHUM': 'AHUMADO',
'ALIC': 'ALICANTE',
'MILA':'MILANESA',
'LA VRIG': 'LA VIRGINIA',
'LA VIRG': 'LA VIRGINIA',
'ALBAH': 'ALBAHACA',
'CONDIM': 'CONDIMENTO',
'SABORIZ.':'SABORIZANTE',
'ESENC':'ESENCIA',
'SURT': 'SURTIDO',
'FID':'FIDEOS',
'AZUC': 'AZUCAR',
'CLAS': 'CLASICO',
'POM': 'POMELO',
'BL/': 'BLACK',
'T/PLUMAS': 'TRES PLUMAS',
'D/CAPO': 'DEL CAPO',
'ETIQ.': 'ETIQUETA',
'J WALKER': 'JOHNNIE WALKER',
'J.WALKER' : 'JOHNNIE WALKER',
'GRAPEF':'GRAPEFRUIT',
'TROP FRUTIS': 'TROPICAL FRUITS',
'INF': 'INFUSIONS',
'PASSIONFR12': 'PASSION FRUIT',
'L/FINO': 'LARGO FINO',
'EST': 'ESTUCHE',
'LGO.': 'LARGO',
'MI*': 'MIX',
'GC': 'GRAN COMIENZO',
'CACH': 'CACHORRO',
'M/G': 'MEDIANO/GRANDE',
'ADULT': 'ADULTOS',
'AD': 'ADULTOS',
'ADUL': 'ADULTOS',
'TR/PRT': 'TRIPLE PROTEINA',
'CAR': 'CARNE',
'B/CERO': 'BAJO CERO',
'BUDW': 'BUDWEISER',
'P/GOLD': 'PURE GOLD',
'P/MALTA':'PURA MALTA',
'ESPUM':'ESPUMANTE',
'ESP':'ESPUMANTE',
'BCO': 'BLANCO',
'E/BRUT': 'EXTRA BRUT',
'EB': 'EXTRA BRUT',
'BN': 'BRUT NATURE',
'B/NATURE':'BRUT NATURE',
'B/BLANCS': 'BLANC DE BLANCS',
'B ROSADO': 'BRUT ROSADO',
'MZNA': 'MANZANA',
'MOSQ M': 'MOSQUITA MUERTA',
'CAS DEL DIABLO': 'CASILLERO DEL DIABLO',
'D/SEC': 'DEMI SEC',
'N/ROSE': 'NATURE ROSE',
'CHAMP':'CHAMPAGNE',
'DCE':'DULCE',
'DCE NAT': 'DULCE NATURE',
'B/NOIRS': 'BLANC DE NOIRS',
'BR/IMPERIAL': 'BRUT IMPERIAL',
'COS ESP': 'COSECHA ESPECIAL',
'EXQTA':'EXQUISITA',
'D.L.ANDES':'DE LOS ANDES',
'S/G':'S/ GAS',
'D/L/PADRES': 'DE LOS PADRES',
'NJA':'NARANJA',
'TRI':'TRIPLE',
'NEG':'NEGRO',
'BOB': 'BON O BON',
'LUCC': 'LUCCHETTI',
'INST':'INSTANTANEA',
'SVE':'SUAVE',
'LV':'LA VIRGINIA',
'MOL':'MOLIDO',
'TOST':'TOSTADO',
'TORR':'TORRADO',
'EQUILIB':'EQUILIBRADO',
'VERD':'VERDURA',
'ESPU':'ESPUMANTE',
'C/PIEL/LOBO':'C/ PIEL DE LOBO',
'E/B':'EXTRA BRUT',
'NAV CORR':'NAVARRO CORREAS',

};

const CORRECCIONES_FAMILIAS = {
  'ADHERESOS': 'ADEREZOS',
  'APERITIVOS.': 'APERITIVOS',
  'ARROZ.': 'ARROZ',
  'CERVEZAS.': 'CERVEZAS',
  'GASEOSAS.': 'GASEOSAS',
  'GOLOSINAS.': 'GOLOSINAS',
  'INFUSIONES.': 'INFUSIONES',
  'LACTEOS.': 'LACTEOS',
};

const CORRECCIONES_RUBROS = {
  'ALIMENTOS P/ PERROS Y GATOS': 'ALIMENTOS PARA MASCOTAS',
  'CONDIM Y ESPECIAS': 'CONDIMENTOS Y ESPECIAS',
  'JABONES Y SUAV P/ ROPA': 'JABONES Y SUAVIZANTES',
  'BAGGIO':'JUGOS',
  'JUGO':'JUGOS',
  'SNACKS':'SNACKS SALUDABLES',
  'ACEITES ESPECIALES':'ACEITES',
  'ACEITES TRADICIONALES':'ACEITES',
  'BAJO GRADO': 'APERITIVOS',
  'VINO DE MESA TETRA':'VINOS',
  'VINOS FINOS':'VINOS',
};

const RUBROS_EXCLUIDOS = new Set([
  'MATERIAL POP',
  'OTROS.',
]);

const RETORNABLES = {
  // Cerveza 1L → envase 2776, 12 unidades
  7010:  { idEnvase: 2776, cantEnvases: 12 },
  7028:  { idEnvase: 2776, cantEnvases: 12 },
  7030:  { idEnvase: 2776, cantEnvases: 12 },
  2854:  { idEnvase: 2776, cantEnvases: 12 },
  7713:  { idEnvase: 2776, cantEnvases: 12 },
  17518: { idEnvase: 2776, cantEnvases: 12 },
  7017:  { idEnvase: 2776, cantEnvases: 12 },
  7038:  { idEnvase: 2776, cantEnvases: 12 },
  7026:  { idEnvase: 2776, cantEnvases: 12 },   // QUILMES CLASICA 12*1000 RET
  // Cerveza 340cc → envase 2781, 24 unidades
  7029:  { idEnvase: 2781, cantEnvases: 24 },
  21680: { idEnvase: 2781, cantEnvases: 24 },
  6582:  { idEnvase: 2781, cantEnvases: 24 },
  // Gaseosa 1L → envase 2776, 8 unidades
  1230:  { idEnvase: 2776, cantEnvases: 8 },
  1224:  { idEnvase: 2776, cantEnvases: 8 },
  1011:  { idEnvase: 2776, cantEnvases: 8 },
  // Gaseosa 1.5L → envase 11071, 8 unidades
  1243:  { idEnvase: 11071, cantEnvases: 8 },
  1214:  { idEnvase: 11071, cantEnvases: 8 },
  1241:  { idEnvase: 11071, cantEnvases: 8 },   // FANTA RET 8*1500
  // Gaseosa 2L → envase 11071, 8 unidades
  1105:  { idEnvase: 11071, cantEnvases: 8 },
  // Gaseosa 2.5L → envase 11071, 8 unidades
  1242:  { idEnvase: 11071, cantEnvases: 8 },
  1200:  { idEnvase: 11071, cantEnvases: 8 },
};

function corregirRubro(rubro) {
  return CORRECCIONES_RUBROS[rubro] || rubro;
}

function corregirFamilia(familia) {
  return CORRECCIONES_FAMILIAS[familia] || familia;
}

function corregirNombre(nombre) {
  let resultado = nombre;
  for (const [error, correcto] of Object.entries(CORRECCIONES_NOMBRES)) {
    const escapado = error.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?<![A-Za-zÀ-ÿ])${escapado}(?![A-Za-zÀ-ÿ])`, 'gi');
    resultado = resultado.replace(regex, correcto);
  }
  return resultado;
}

function request(options, body = null) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch (e) {
          reject(new Error(`Error parseando respuesta: ${data.substring(0, 300)}`));
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// Si Chess responde sin datos, deja en el log qué contestó (código HTTP y el comienzo de la respuesta)
function avisarVacio(nombre, res) {
  console.warn(`⚠️ ${nombre}: respuesta vacía. HTTP ${res.status}. Chess contestó: ${JSON.stringify(res.body).substring(0, 300)}`);
}

// Chess a veces contesta "Hay una consulta en curso" (HTTP 429). En ese caso se espera y se vuelve a
// intentar (cada vez se espera más). Si sigue ocupado, se corta: el Action queda en rojo
// y no se toca productos.json.
const ESPERAS_SEGUNDOS = [2, 5, 10, 15, 20, 30, 30, 30, 30, 30, 30, 30, 30];

async function pedir(nombre, options) {
  for (let intento = 0; ; intento++) {
    const res = await request(options);
    if (res.status !== 429) return res;

    const detalle = JSON.stringify(res.body).substring(0, 200);
    if (intento >= ESPERAS_SEGUNDOS.length) {
      throw new Error(`${nombre}: Chess siguió ocupado (HTTP 429) después de ${intento + 1} intentos. ${detalle}`);
    }
    const segundos = ESPERAS_SEGUNDOS[intento];
    console.warn(`⏳ ${nombre}: Chess está ocupado (HTTP 429). Espero ${segundos}s y reintento (${intento + 1}/${ESPERAS_SEGUNDOS.length}). ${detalle}`);
    await new Promise(resolve => setTimeout(resolve, segundos * 1000));
  }
}

async function login() {
  const body = JSON.stringify({ usuario: USUARIO, password: PASSWORD });
  const res = await request({
    hostname: BASE,
    path: '/AR965/web/api/chess/v1/auth/login',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    }
  }, body);
  if (!res.body.sessionId) throw new Error('Login fallido: ' + JSON.stringify(res.body));
  console.log('✅ Login OK');
  return res.body.sessionId;
}

async function getArticulos(sessionId) {
  let todos = [];
  let lote = 1;

  while (true) {
    const res = await pedir(`Artículos (lote ${lote})`, {
      hostname: BASE,
      path: `/AR965/web/api/chess/v1/articulos/?nroLote=${lote}`,
      method: 'GET',
      headers: { 'Accept': 'application/json', 'Cookie': sessionId }
    });

    const articulos = res.body?.Articulos?.eArticulos || [];
    if (articulos.length === 0) {
      // Lo normal es que el último lote venga vacío con HTTP 200; cualquier otra cosa queda anotada en el log
      if (lote === 1 || res.status !== 200) avisarVacio(`Artículos (lote ${lote})`, res);
      break;
    }

    todos = todos.concat(articulos);
    console.log(`  Lote ${lote}: ${articulos.length} artículos (total: ${todos.length})`);
    lote++;
  }

  console.log(`✅ Total artículos: ${todos.length}`);
  return todos;
}

async function getPrecios(sessionId) {
  const res = await pedir('Precios', {
    hostname: BASE,
    path: '/AR965/web/api/chess/v1/listaPrecios/?Lista=3',
    method: 'GET',
    headers: { 'Accept': 'application/json', 'Cookie': sessionId }
  });
  const precios = res.body?.dsListaPreciosApi?.eListaPrecios || [];
  if (precios.length === 0) avisarVacio('Precios', res);
  console.log(`✅ Precios: ${precios.length}`);
  return precios;
}

async function getStock(sessionId) {
  const hoy = new Date();
  const fecha = `${String(hoy.getDate()).padStart(2, '0')}/${String(hoy.getMonth() + 1).padStart(2, '0')}/${hoy.getFullYear()}`;

  const res = await pedir('Stock', {
    hostname: BASE,
    path: `/AR965/web/api/chess/v1/stock/?idDeposito=${ID_DEPOSITO}&frescura=true&fechaStock=${encodeURIComponent(fecha)}`,
    method: 'GET',
    headers: { 'Accept': 'application/json', 'Cookie': sessionId }
  });

  const items = res.body?.dsStockFisicoApi?.dsStock || [];
  if (items.length === 0) avisarVacio('Stock', res);
  console.log(`✅ Registros de stock: ${items.length}`);

  // Sumar cantBultos por idArticulo
  const stockMap = {};
for (const item of items) {
  if (!stockMap[item.idArticulo]) stockMap[item.idArticulo] = 0;
  stockMap[item.idArticulo] += (item.cantBultos || 0) + (item.cantUnidades || 0);
}

  const conStock = Object.values(stockMap).filter(v => v > 0).length;
  console.log(`✅ Artículos con stock > 0: ${conStock}`);

  return stockMap;
}

function getAgrupacion(eAgrupaciones, tipo) {
  const ag = eAgrupaciones?.find(a => a.idFormaAgrupar === tipo);
  return ag?.desAgrupacion || '';
}

async function main() {
  if (!USUARIO || !PASSWORD) throw new Error('Faltan CHESS_USUARIO y CHESS_PASSWORD');

  const sessionId = await login();

  // Una consulta por vez, esperando que termine la anterior (Chess rechaza las que llegan mientras hay otra en curso)
  const stockMap = await getStock(sessionId);
  const precios = await getPrecios(sessionId);
  const articulos = await getArticulos(sessionId);

  // Si Chess devuelve vacío NO se pisa productos.json: el Action falla (queda en rojo)
  // y la web conserva el último catálogo bueno.
  const cantStock = Object.keys(stockMap).length;
  if (articulos.length === 0 || precios.length === 0 || cantStock === 0) {
    throw new Error(
      `Chess devolvió datos vacíos (artículos: ${articulos.length}, precios: ${precios.length}, stock: ${cantStock}). ` +
      'No se actualiza productos.json.'
    );
  }

  const precioMap = {};
const bonificacionMap = {};
for (const p of precios) {
  if (!p.Anulado) {
    precioMap[p.id_articulo] = p.Precio_Final;
    bonificacionMap[p.id_articulo] = p.Precio_Bonificacion || 0;
  }
}

const preciosEnvases = {};
for (const art of articulos) {
  if (ENVASES_IDS.has(art.idArticulo) && precioMap[art.idArticulo]) {
    preciosEnvases[art.idArticulo] = {
      precio: precioMap[art.idArticulo],
      unidadesBulto: art.unidadesBulto || 1
    };
  }
}

  const productos = articulos
 .filter(a =>
  !a.anulado &&
  precioMap[a.idArticulo] > 0 &&
  (stockMap[a.idArticulo] || 0) > 0 &&
  !FAMILIAS_EXCLUIDAS.has(getAgrupacion(a.eAgrupaciones, 'FAMILIAS')) &&
  !PRODUCTOS_EXCLUIDOS.has(a.idArticulo) &&
  !RUBROS_EXCLUIDOS.has(getAgrupacion(a.eAgrupaciones, 'RUBROS'))
)

   .map(a => ({
  id: a.idArticulo,
  nombre: corregirNombre(a.desArticulo),
  unidadesBulto: a.unidadesBulto,
  codBarra: a.codBarraUnidad || '',
 familia: corregirFamilia(getAgrupacion(a.eAgrupaciones, 'FAMILIAS')),
rubro: corregirRubro(getAgrupacion(a.eAgrupaciones, 'RUBROS')),
  precio: precioMap[a.idArticulo] || 0,
  descuento: bonificacionMap[a.idArticulo] || 0, 
  stock: stockMap[a.idArticulo] || 0,
  retornable: RETORNABLES[a.idArticulo] || null,
}));

  console.log(`✅ Productos con precio y stock: ${productos.length}`);

  if (productos.length === 0) {
    throw new Error('0 productos con precio y stock. No se actualiza productos.json.');
  }

  // Si el catálogo nuevo trae menos de la mitad de productos que el anterior, algo falló a mitad de camino:
  // no se pisa productos.json (el Action queda en rojo y la web conserva el catálogo anterior).
  let totalAnterior = 0;
  try {
    totalAnterior = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'productos.json'), 'utf8')).total || 0;
  } catch (e) { /* no hay catálogo anterior: se sigue */ }
  if (totalAnterior > 0 && productos.length < totalAnterior * 0.5) {
    throw new Error(
      `El catálogo nuevo tiene ${productos.length} productos y el anterior ${totalAnterior}: parece incompleto. ` +
      'No se actualiza productos.json.'
    );
  }

  const output = {
    ultima_actualizacion: new Date().toISOString(),
    total: productos.length,
    envases: preciosEnvases,
    productos
  };

  const dir = path.join(process.cwd(), 'data');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'productos.json'), JSON.stringify(output, null, 2));
  console.log('✅ Guardado en data/productos.json');
}

main().catch(err => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});