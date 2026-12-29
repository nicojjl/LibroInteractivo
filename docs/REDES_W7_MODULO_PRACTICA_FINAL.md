# Redes · W7: Módulo final «Redes en la práctica» (`#redes-practica-final`)

- **SHA de partida:** `b6217b6` (`main`)
- **Nota de integridad:** se verificó con búsqueda recursiva que **no existe archivo `03b`** en este checkout local; por ello el módulo implementa **12 encargos originales** ordenados por dificultad (*Inicial*, *Intermedio* y *Avanzado*) en [practica-final.json](file:///d:/----/opt-auditoria-0f1b6c6/redes/data/practica-final.json), evitando inventar referencias inexistentes.
- **Integración en el curso:** nueva ruta opcional **`#redes-practica-final`** en [redes-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/redes-route.js) (sin alterar `redes/data/catalog.json`, sus 8 módulos, 32 clases ni el progreso guardado).
- **Figuras reutilizadas + original:** reutiliza los 10 SVG del curso (incluyendo `stp-redundancia.svg` y `wifi-plano.svg`) y añade el diagrama original [practica-integradora.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/practica-integradora.svg) que separa **vista física** (cableado, STP, AP) de **vista lógica** (VLAN, subredes IPv4, NAT/ACL).
- **Lectura offline:** los archivos JSON y SVG quedan dentro de `redes/`, sin dependencias de WASM ni simulador; se regenera `sw.js` con `npm run build:sw`.
