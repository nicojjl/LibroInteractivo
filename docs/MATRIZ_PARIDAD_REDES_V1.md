# Matriz de paridad v1 — Laboratorio libre de Redes (base para Rust/WASM)

Rama de trabajo: `redes-rust-wasm` (creada desde `redes-curso-completo` @ `5e71152`).
Objetivo: delimitar la primera entrega del motor **Rust/WASM** (`rust/redes-wasm`) manteniendo operativo el laboratorio actual en JavaScript durante la transición.

## 1. Inventario real del estado actual

### Rutas del libro

- `#redes-bienvenida` — Programa de 8 módulos, 32 clases y 8 certámenes.
- `#redes-laboratorio` — Laboratorio libre vacío estilo Packet Tracer (`isFreeLab: true`).
- `#redes-m01-l1` … `#redes-m08-l4` — 32 clases con escenarios guiados PEOE inline (`redes/data/practice-scenarios.json`).
- `#redes-m01-lab` … `#redes-m08-lab` — 8 certámenes prácticos (`redes/data/labs.json`; M08 incluye variantes A y B).
- `#tel335-simulador-red` — Boceto LAN L2 independiente del curso Aplicación web (`js/net-sim-engine.js`).

### Archivos y responsabilidades actuales

| Capa | Archivo | Estado / responsabilidad |
| --- | --- | --- |
| Motor JS | `js/redes-engine.js` | IPv4/VLSM, IPv6, catálogo de interfaces (`CABLE_TYPES`, `getPortStatuses`, `canConnectPort`), `connectNodes`, L2/VLAN, L3/rutas estáticas, DHCP/DNS, NDP/ICMPv6, consola y `evidenceLog`/`topologyRev`. |
| Evaluador JS | `js/redes-grader.js` | Rúbrica 40/30/30 (20 práctica registrada en `topologyRev` vigente + 10 interpretación). |
| Vista JS | `js/redes-lab-view.js` | Lienzo SVG interactivo, familia SVG uniforme, paleta **Automático / Ethernet**, menú de puertos anclado, cable provisional, inspector lateral (`Interfaces`, `Configuración`, `Consola`), `rAF` + caché de enlaces SVG (`activeLinkCache`). |
| Enrutador JS | `js/redes-route.js` | Carga diferida de assets, datos y montaje de lecciones, práctica guiada, lab libre y certámenes. |
| Estilos | `css/redes.css` + tokens `--pt-*` en `css/net-sim.css` | 4 temas (`paper`, `light`, `coal`, `ayu`). |
| Candidato Rust | `rust/redes-wasm/` (`Cargo.toml`, `rust-toolchain.toml`, `src/lib.rs`) | `SCHEMA_VERSION = 1`, paridad inicial IPv4/VLSM/IPv6 y dos exportaciones ABI (`redes_schema_version`, `redes_same_subnet_u32`). **Sin compilar aún en este host Windows** (`rustc`, `cargo`, `rustup`, `wasm-pack` ausentes). |
| CI | `.github/workflows/validate.yml`, `.github/workflows/redes-wasm.yml` | `test:redes:unit` en `validate`, `test:redes:browser` en `browser` y workflow `rust-wasm` fijado a Rust `1.82.0`. |

### Formatos guardados (`localStorage`)

| Clave | Declaración | Uso |
| --- | --- | --- |
| `pybook_redes_progress_v1` | `js/storage.js` (`REDES_PROGRESS`) | Arreglo de IDs de clases/certámenes completados. |
| `pybook_redes_labs_v1` | `js/storage.js` (`REDES_LABS`) | Mapa `{ [labId]: { variantId, topology, evidence, freeReport, submitted, lastResult, updatedAt } }`. |

> **Nota v1 Rust/WASM:** El laboratorio libre actual no persiste todavía en una clave propia (`isFreeLab` retorna sin guardar). En la v1 del proyecto Rust se definirá un formato propio versionado (Encargo 21) sin alterar `pybook_redes_progress_v1` ni `pybook_redes_labs_v1`.

## 2. Separación estricta: comportamiento de red vs. presentación

| Pertenece al motor Rust/WASM | Pertenece a JavaScript (interfaz) |
| --- | --- |
| Identidades estables (dispositivos, interfaces, enlaces, paquetes), nombre editable separado del ID | Coordenadas de cámara, zoom, selección visual, menú anclado y foco de teclado |
| Catálogo de perfiles, medios compatibles, ocupación y reglas de enlace (`auto`, `ethernet`, consola) | Paleta de cables, cable provisional que sigue el puntero, SVG de equipos y paneles frontal/trasero |
| Estado administrativo (`shutdown`/up), estado operativo y estado efectivo del enlace + causa estructurada | Colores de triángulos de estado, etiquetas y animaciones (consumen eventos, jamás avanzan el reloj) |
| Reloj discreto, cola de eventos ordenada por `(instante, secuencia)` y límites contra bucles L2 | Visor paginado de eventos, filtros ARP/ICMP, registro accesible (`aria-live`) |
| Switching MAC por VLAN, ARP/caché, ICMP, IPv4/LPM, troncales VLAN, DHCP, DNS, IPv6/NDP | Formularios del inspector, consola interactiva y resaltado del cable en el lienzo |
| Evaluación estructural y de comportamiento, dependencias y revisión de evidencias | Panel «Comprobar avance», pistas graduadas y navegación al equipo/puerto pertinente |

## 3. Matriz de paridad inicial (alcance v1 del laboratorio libre)

| Acción (ref. Packet Tracer) | Entradas | Cambio de estado en el motor | Vista esperada en LibroInteractivo | Prueba reproducible |
| --- | --- | --- | --- | --- |
| Colocar equipo (`PC`, `Switch`, `Router`, `Servidor`) | `{ type, label?, x, y }` | Crea dispositivo con ID y MAC deterministas, interfaces según perfil, incrementa `rev` | Aparece icono SVG con solo el nombre debajo; el inspector muestra modelo e interfaces | Unit + Chromium: `#redes-laboratorio` → `+ PC`, `+ Router` |
| Mover equipo | `{ nodeId, x, y }` | Actualiza posición visual sin cambiar enlaces, MAC ni `rev` de red | El nodo se desplaza fluido con `rAF`; solo se actualizan los cables conectados | Chromium: drag + `ArrowLeft` manteniendo foco |
| Renombrar equipo | `{ nodeId, label }` | Cambia `label` editable conservando `id`, enlaces y cachés | Se actualiza la etiqueta visible y el encabezado del inspector | Unit: `rename` conserva enlaces y cachés |
| Elegir cable (`Automático` / `Ethernet`) y puertos | `{ cableType, srcNode, srcPort?, dstNode, dstPort? }` | Valida existencia, compatibilidad de medio y ocupación; si es `auto`, selecciona par libre concreto + explicación | Menú anclado lista nombre completo, `Libre` / `Ocupado` / `No compatible` y motivo; cable provisional en escritorio; `Esc` cancela sin cambios | Unit + Chromium: `PC FastEthernet0 → Router GigabitEthernet0/0/0`, `RS 232` rechazado, ocupado, `Esc` |
| Seleccionar y desconectar cable | `{ linkId }` | Elimina vínculo, libera ambas interfaces, limpia simulación, incrementa `rev` | Barra con ambos extremos + **Desconectar**; ambos puertos vuelven a `Libre` | Chromium: resaltar desde `Interfaces` y desconectar |
| Configurar IPv4 / prefijo / gateway / interfaz `up`/`down` | `{ nodeId, ifaceId?, ip?, prefix?, gateway?, up? }` | Valida formato y rango; separa estado administrativo de estado físico; invalida caché/evidencia obsoleta; incrementa `rev` | Inspector refleja cambios o error concreto preservando estado previo | Unit + Chromium: editar IPv4 inválida rechazado; `shutdown` mantiene cable pero corta ping |
| Ejecutar `ping` (paso a paso o continuo) | `{ srcId, dstId, mode }` | Planifica eventos discretos `(instante, seq)`: ARP Request/Reply + ICMP Echo Request/Reply; actualiza tabla MAC y caché ARP | 1.º ping muestra ARP + ICMP; 2.º ping reutiliza caché ARP; fallo expone causa estructurada | Unit + Chromium: caché vacía vs. poblada, cable roto, máscara distinta, IP duplicada |

## 4. Delimitación de entregas

- **Entrega 1 (Encargos 03–12):** núcleo Rust/WASM del laboratorio libre (entidades, comandos, catálogo, cables, estado efectivo, planificador discreto, Ethernet/MAC, ARP/ICMP, enlace WASM en Chromium e inspector).
- **Entrega 2 (Encargos 13–23):** IPv4/LPM/rutas, VLAN/troncales, límite de bucles L2, DHCP, DNS, IPv6/NDP, consola didáctica, visor de paquetes, guardado/recuperación versionado, benchmark Rust vs. JS (con/sin Worker) y aceptación integral.
- **Entrega 3 (Encargos 24–32):** contrato de actividad evaluable, evaluador estructural y de comportamiento, dependencias/porcentaje, panel «Comprobar avance», piloto 20/20/20/20/20, mutaciones, plantilla de autoría y entrega final.

## 5. Bloqueo de entorno detectado

En este host Windows no están instalados `rustc`, `cargo`, `rustup` ni `wasm-pack`. Para ejecutar los encargos Rust/WASM (03–32) con compilación real, `cargo test` y pruebas WASM reales en Chromium se requiere instalar Rust `1.82.0` con target `wasm32-unknown-unknown` (o ejecutar esas compilaciones en un runner/CI con Rust disponible).
