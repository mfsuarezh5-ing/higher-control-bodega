# HGR Higher · Control de entrada y salida de material – Bodega

App web para registrar cada **entrada** y **salida** de materia prima de la bodega de HIGHER SAS (hilos, suelas, cueros, insumos…). Cada movimiento queda guardado para siempre en Google Sheets: quién sacó o recibió, qué material, cuánto, fecha, hora, para qué y con qué documento.

- **Salida**: quién recibe (y su C.C.), área / destino, motivo, doc. soporte (OT), materiales, observaciones.
- **Entrada**: proveedor / origen, remisión o factura, estado (conforme / con novedad), materiales, quién entrega y quién recibe.
- **Formato HGR-BOD-F01**: cada movimiento se imprime o se guarda en PDF con el formato oficial, ya lleno.
- **Historial**: búsqueda por fechas, persona, material, OT o consecutivo; toque un movimiento para reimprimir su formato.
- **Compilado / cierre del día**: PDF con todas las entradas y salidas del periodo, total por material, retiros por persona y firmas.
- Consecutivos automáticos: `S-00001` (salidas) y `E-00001` (entradas).
- Aprende sola: materiales, códigos y personas nuevos quedan sugeridos la siguiente vez.

## Puesta en marcha (una sola vez)

### 1. Base de datos (Google Sheets)
1. En Google Drive (cuenta de Higher) cree una hoja de cálculo: **HGR Control de bodega**.
2. Menú **Extensiones › Apps Script**. Borre el contenido y pegue todo el archivo [`Code.gs`](Code.gs). Guarde (💾).
3. Arriba, elija la función **configurar** y presione **▶ Ejecutar**. Acepte los permisos.
   Se crean las pestañas *Salidas, Entradas, Materiales y Personas*.
4. Cambie la clave: **⚙ Configuración del proyecto › Propiedades del script › CLAVE** (viene `higher2026`).
5. **Implementar › Nueva implementación › ⚙ Aplicación web**
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
   - Copie la URL que termina en **/exec**.

### 2. Publicar la app (GitHub Pages)
En este repositorio: **Settings › Pages › Branch: `main` / root › Save**. En un minuto queda en
`https://mfsuarezh5-ing.github.io/higher-control-bodega/`

### 3. Conectar
Abra la app, toque **⚙** y pegue la URL `/exec`, la clave, su nombre y su C.C.
(Para que todos los equipos queden conectados sin configurar, pegue la URL en `URL_FIJA` dentro de `index.html`.)

> Si después cambia `Code.gs`: **Implementar › Gestionar implementaciones › ✏ › Versión: nueva versión**.

## Seguridad
El código es público, pero los datos no: viven solo en la hoja de Google de Higher y la app solo escribe o lee con la clave de acceso.
