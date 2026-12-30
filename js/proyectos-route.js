/* Despachador diferido para la sección Python → Proyectos guiados.
 * Permite agregar proyectos sin aumentar el tamaño del núcleo JS (loader.js).
 */
(function () {
  "use strict";
  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTES = {
    "proy-cierre-caja": { file: "js/proyecto-cierre-caja.js", fn: "_renderProyectoCierreCaja" },
    "proy-inventario-tienda": { file: "js/proyecto-inventario-tienda.js", fn: "_renderProyectoInventarioTienda" },
    "proy-ordenes-servicio": { file: "js/proyecto-ordenes-servicio.js", fn: "_renderProyectoOrdenesServicio" },
    "proy-conciliacion-pagos": { file: "js/proyecto-conciliacion-pagos.js", fn: "_renderProyectoConciliacionPagos" },
    "proy-reservas-sqlite": { file: "js/proyecto-reservas-sqlite.js", fn: "_renderProyectoReservasSqlite" },
  };
  const loaded = new Map();

  function loadScript(rel) {
    if (loaded.has(rel)) return loaded.get(rel);
    const hash = window.BOOK_MANIFEST?.assetHashes?.[rel];
    const url = hash ? `${rel}?v=${encodeURIComponent(hash)}` : rel;
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = url;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => {
        loaded.delete(rel);
        reject(new Error(`No se pudo cargar ${rel}`));
      };
      document.head.appendChild(s);
    });
    loaded.set(rel, p);
    return p;
  }

  PyBook._renderProyectoRoute = async function (id, token) {
    const spec = ROUTES[id] || ROUTES["proy-cierre-caja"];
    if (typeof PyBook[spec.fn] !== "function") await loadScript(spec.file);
    if (typeof PyBook[spec.fn] === "function") return PyBook[spec.fn](token);
  };
})();
