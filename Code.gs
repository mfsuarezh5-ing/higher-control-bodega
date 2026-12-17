/**
 * HGR HIGHER · Control de entrada y salida de material – Bodega (formato HGR-BOD-F01)
 * Backend en Google Apps Script + Google Sheets. Cada movimiento queda guardado
 * para siempre en la hoja: quién sacó o recibió, qué, cuánto, fecha, hora y para qué.
 *
 * Instalación (una sola vez):
 *  1. Cree una hoja de cálculo nueva en Google Drive (p. ej. "HGR Control de bodega").
 *  2. Extensiones > Apps Script. Borre lo que haya y pegue este archivo completo. Guarde.
 *  3. Elija la función  configurar  y presione ▶ Ejecutar. Acepte los permisos.
 *     Crea las pestañas Salidas, Entradas, Materiales y Personas.
 *  4. Cambie la clave de acceso: ⚙ Configuración del proyecto > Propiedades del script >
 *     propiedad CLAVE (por defecto: higher2026).
 *  5. Implementar > Nueva implementación > ⚙ Aplicación web.
 *     Ejecutar como: Yo.  Quién tiene acceso: Cualquier usuario.
 *     Copie la URL que termina en /exec y péguela en la app (⚙ Ajustes).
 *  Si luego cambia este código: Implementar > Gestionar implementaciones > ✏ > Versión: nueva.
 */

const ZONA = 'America/Bogota';

const COLUMNAS = ['Consecutivo', 'Movimiento', 'Fecha', 'Hora', 'Código / Ref.', 'Material', 'Unidad',
  'Cantidad', 'Obs. ítem', 'Proveedor / Origen', 'Área / Destino', 'Doc. soporte', 'Motivo',
  'Entregado por', 'C.C. entrega', 'Recibido por', 'C.C. recibe', 'Estado', 'Observaciones', 'Registró'];

const HOJAS = {
  Salidas: COLUMNAS,
  Entradas: COLUMNAS,
  Materiales: ['Código / Ref.', 'Material', 'Unidad', 'Categoría'],
  Personas: ['Nombre', 'Área / Sección', 'C.C.']
};

function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(HOJAS).forEach(function (nombre) {
    let sh = ss.getSheetByName(nombre);
    if (!sh) sh = ss.insertSheet(nombre);
    const enc = HOJAS[nombre];
    sh.getRange(1, 1, 1, enc.length).setValues([enc])
      .setFontWeight('bold').setBackground('#111111').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), enc.length).setNumberFormat('@'); // todo como texto
    if (enc === COLUMNAS) sh.getRange('H:H').setNumberFormat('0.###');
  });
  ['Hoja 1', 'Sheet1'].forEach(function (n) {
    const h = ss.getSheetByName(n);
    if (h && ss.getSheets().length > 1) ss.deleteSheet(h);
  });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('CLAVE')) props.setProperty('CLAVE', 'higher2026');
}

function doGet(e) { return responder(e.parameter || {}); }

function doPost(e) {
  let p = {};
  try { p = JSON.parse(e.postData.contents); } catch (err) { p = e.parameter || {}; }
  return responder(p);
}

function responder(p) {
  let res;
  try {
    const clave = PropertiesService.getScriptProperties().getProperty('CLAVE');
    if (clave && String(p.clave || '') !== clave) throw new Error('Clave de acceso incorrecta');
    switch (p.accion) {
      case 'catalogos': res = catalogos(); break;
      case 'salida': res = registrar('Salidas', 'S', 'SALIDA', p); break;
      case 'entrada': res = registrar('Entradas', 'E', 'ENTRADA', p); break;
      case 'consultar': res = consultar(p); break;
      default: throw new Error('Acción no válida');
    }
  } catch (err) {
    res = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(res))
    .setMimeType(ContentService.MimeType.JSON);
}

function hoja(nombre) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nombre);
  if (!sh) throw new Error('Falta la pestaña ' + nombre + '. Ejecute "configurar" en Apps Script.');
  return sh;
}

function t(v, fmt) {
  if (v instanceof Date) return Utilities.formatDate(v, ZONA, fmt || 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : String(v).trim();
}

function catalogos() {
  const mat = hoja('Materiales').getDataRange().getValues().slice(1)
    .filter(function (r) { return r[1]; })
    .map(function (r) { return { codigo: t(r[0]), material: t(r[1]), unidad: t(r[2]), categoria: t(r[3]) }; });
  const per = hoja('Personas').getDataRange().getValues().slice(1)
    .filter(function (r) { return r[0]; })
    .map(function (r) { return { nombre: t(r[0]), area: t(r[1]), cc: t(r[2]) }; });
  return { ok: true, materiales: mat, personas: per };
}

function registrar(nombreHoja, prefijo, movimiento, p) {
  const s = function (k) { return String(p[k] || '').trim(); };
  const items = (p.items || []).filter(function (it) {
    return String(it.material || '').trim() && Number(it.cantidad) > 0;
  });
  if (!items.length) throw new Error('Agregue al menos un material con cantidad');
  if (!s('origen')) throw new Error('Falta Proveedor / Origen');
  if (!s('destino')) throw new Error('Falta Área / Destino');
  if (!s('motivo')) throw new Error('Falta el motivo');
  if (!s('recibe')) throw new Error('Falta quién recibe');

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = hoja(nombreHoja);
    const props = PropertiesService.getScriptProperties();
    const n = Number(props.getProperty('CONSEC_' + prefijo) || 0) + 1;
    props.setProperty('CONSEC_' + prefijo, String(n));
    const numero = prefijo + '-' + ('00000' + n).slice(-5);
    const ahora = new Date();
    const fecha = Utilities.formatDate(ahora, ZONA, 'yyyy-MM-dd');
    const hora = Utilities.formatDate(ahora, ZONA, 'HH:mm:ss');

    const filas = items.map(function (it) {
      return [numero, movimiento, fecha, hora, String(it.codigo || '').trim(), String(it.material).trim(),
        String(it.unidad || '').trim(), Number(it.cantidad), String(it.obs || '').trim(),
        s('origen'), s('destino'), s('documento'), s('motivo'),
        s('entrega'), s('ccEntrega'), s('recibe'), s('ccRecibe'),
        s('estado') || (movimiento === 'ENTRADA' ? 'Conforme' : ''), s('observaciones'), s('registro')];
    });
    const inicio = sh.getLastRow() + 1;
    sh.getRange(inicio, 1, filas.length, COLUMNAS.length).setNumberFormat('@');
    sh.getRange(inicio, 8, filas.length, 1).setNumberFormat('0.###');
    sh.getRange(inicio, 1, filas.length, COLUMNAS.length).setValues(filas);

    aprenderMateriales(items);
    if (movimiento === 'SALIDA') aprenderPersona(s('recibe'), s('destino'), s('ccRecibe'));
    if (s('entrega')) aprenderPersona(s('entrega'), movimiento === 'SALIDA' ? 'Bodega' : s('origen'), s('ccEntrega'));
    if (movimiento === 'ENTRADA') aprenderPersona(s('recibe'), 'Bodega', s('ccRecibe'));
    return { ok: true, numero: numero, fecha: fecha, hora: hora };
  } finally {
    lock.releaseLock();
  }
}

// Agrega al catálogo los materiales nuevos para que la próxima vez salgan sugeridos
function aprenderMateriales(items) {
  const sh = hoja('Materiales');
  const datos = sh.getDataRange().getValues();
  const idx = {};
  for (let i = 1; i < datos.length; i++) idx[t(datos[i][1]).toLowerCase()] = i + 1;
  const nuevos = [];
  items.forEach(function (it) {
    const nom = String(it.material).trim(), k = nom.toLowerCase();
    if (!idx[k]) {
      idx[k] = -1;
      nuevos.push([String(it.codigo || '').trim(), nom, String(it.unidad || '').trim(), '']);
    } else if (idx[k] > 0 && it.codigo && !t(datos[idx[k] - 1][0])) {
      sh.getRange(idx[k], 1).setValue(String(it.codigo).trim());
    }
  });
  if (nuevos.length) sh.getRange(sh.getLastRow() + 1, 1, nuevos.length, 4).setValues(nuevos);
}

function aprenderPersona(nombre, area, cc) {
  if (!nombre) return;
  const sh = hoja('Personas');
  const datos = sh.getDataRange().getValues();
  for (let i = 1; i < datos.length; i++) {
    if (t(datos[i][0]).toLowerCase() === nombre.toLowerCase()) {
      if (cc && !t(datos[i][2])) sh.getRange(i + 1, 3).setValue(cc);
      if (area && !t(datos[i][1])) sh.getRange(i + 1, 2).setValue(area);
      return;
    }
  }
  sh.appendRow([nombre, area || '', cc || '']);
}

function consultar(p) {
  const desde = p.desde || '0000-00-00';
  const hasta = p.hasta || '9999-99-99';
  const out = { ok: true };
  ['Salidas', 'Entradas'].forEach(function (nombre) {
    const clave = nombre.toLowerCase();
    if (p.tipo && p.tipo !== 'ambos' && p.tipo !== clave) return;
    out[clave] = hoja(nombre).getDataRange().getValues().slice(1)
      .filter(function (r) { return r[0]; })
      .map(function (r) {
        const o = {};
        COLUMNAS.forEach(function (h, i) { o[h] = t(r[i], i === 3 ? 'HH:mm:ss' : 'yyyy-MM-dd'); });
        return o;
      })
      .filter(function (o) { return o.Fecha >= desde && o.Fecha <= hasta; });
  });
  return out;
}
