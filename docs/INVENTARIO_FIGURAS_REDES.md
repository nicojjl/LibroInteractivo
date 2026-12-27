# Inventario de SVG, iconos y topologías de Redes

Inventario realizado antes de evaluar cualquier retiro del simulador interactivo, para conservar los recursos propios útiles y garantizar que las clases funcionen con SVG/HTML independientes (sin cargar el motor ni WebAssembly).

## 1. Recursos existentes inventariados

| Origen | Recurso / función | Qué contiene | Decisión |
| :--- | :--- | :--- | :--- |
| `js/redes-lab-view.js:37` | `deviceIcon(type)` | 5 iconos vectoriales monocromáticos de línea (`pc`, `switch`, `router`, `server`, `cloud`) adaptables a `--pt-*`. | **Extraído** a [redes/figuras/iconos-equipos.svg](file:///D:/----/opt-auditoria-0f1b6c6/redes/figuras/iconos-equipos.svg) (`#eq-pc`, `#eq-switch`, `#eq-router`, `#eq-server`, `#eq-cloud`). |
| `js/redes-lab-view.js:124` | `deviceHardwareSvg(node, portStatuses)` | Vista frontal/trasera de puertos para el inspector interactivo del simulador. | **Conservar solo si se mantiene el inspector**; para clases estáticas es más claro una tabla o rótulo de puerto (`Fa0/1 · Acceso V10`). |
| `js/redes-lab-view.js:1439` | `miniIcon(pathD)` | Micro-iconos de botones (rayo, paso, reiniciar, papelera). | Genéricos de toolbar; no requieren extracción para las clases. |
| `js/net-sim-view.js:29, 40` | `makePcSvg()`, `makeSwitchSvg()` | Siluetas antiguas del boceto inicial (`PC-1 → Switch-0 → PC-2`). | **Reemplazadas** por los símbolos monocromáticos de `redes/figuras/iconos-equipos.svg`. |
| `js/redes-route.js:240` | `buildLessonSvg(lesson)` | Diagrama lineal genérico de 3 cajas unidas por flechas. | **Reemplazado progresivamente** en las clases piloto por figuras SVG independientes con equipos, puertos, IP/VLAN y cableado simple sin flechas. Se mantiene como respaldo para las demás clases hasta migrar cada módulo. |
| `assets/sidebar-icons.svg` | Sprite del shell | Iconos de navegación global del libro. | **Se conserva sin cambios**. |
| `assets/og-image.svg` | Miniatura social | Imagen de portada del sitio. | **Se conserva sin cambios**. |

## 2. Tres figuras piloto creadas (independientes, sin motor ni WASM)

Todas viven como archivos SVG autónomos en `redes/figuras/`, con `<title>`, `<desc>`, `@media (prefers-color-scheme: dark)` para apertura directa y clases CSS `.rfig-svg` para heredar al instante los 4 temas del libro (`paper`, `light`, `coal`, `ayu`). Se hidratan mediante `fetch` + `DOMParser` + `importNode` (sin `innerHTML`) y mantienen `<img>` de respaldo.

| Figura | Archivo | Clase donde se integra | Pregunta concreta | Convenciones aplicadas |
| :--- | :--- | :--- | :--- | :--- |
| **Primera LAN** | `redes/figuras/primera-lan.svg` | `#redes-m01-l3` | ¿Pertenecen Est-A (`192.168.40.10/24`) y Est-B (`192.168.40.20/24`) a la misma subred para comunicarse sin router? | Cableado con líneas simples (sin flechas), puertos (`Fa0`, `Fa0/1`, `Fa0/2`), IPs `/24` y estado textual (`UTP · activo`). |
| **ARP y ping** | `redes/figuras/arp-y-ping.svg` | `#redes-m02-l3` | ¿Qué equipos reciben la solicitud ARP en difusión, cuáles reciben la respuesta ARP y cómo viaja el intercambio ICMP? | 3 viñetas verticales; flechas solo para tráfico; difusión con trazo discontinuo (`FF:FF:FF:FF:FF:FF`) vs. unicast continuo; indica quién recibe cada mensaje. |
| **VLAN y troncal** | `redes/figuras/vlan-y-troncal.svg` | `#redes-m05-l3` | Si se quita VLAN 20 del enlace troncal `Gi0/1`, ¿qué tráfico sigue pasando y cuál se bloquea? | Dos switches (`SW-1`, `SW-2`), acceso marcado (`Fa0/1 · V10` continuo, `Fa0/2 · V20` discontinuo), troncal `Gi0/1 — Gi0/1`, y comparación inferior `allowed=10,20` vs. `allowed=10` (`pasa ✓` / `bloqueada ×`). |

## 3. Verificación realizada

- **Sin motor ni WASM:** al abrir `#redes-m01-l3`, `#redes-m02-l3` y `#redes-m05-l3`, no se descarga `assets/redes_wasm.wasm` ni se instancia `redes-lab-view.js`.
- **Responsivo 390 px y tema oscuro (`coal`):** verificado en Chromium sin desbordamiento horizontal (`overflow: 0`) y con contraste legible.
- **Formato alternativo:** cada figura conserva `<details>Alternativa textual equivalente</details>` con el detalle completo de conexiones, puertos, direcciones y estados.
