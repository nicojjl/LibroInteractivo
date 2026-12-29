# Redes · W1: Plan de ampliación y mapa de prerrequisitos

- **SHA de partida:** `0e890e6` (`main`)
- **Inventario real verificado:** `redes/data/catalog.json` (`8` módulos, `32` clases), `redes/data/guias.json` (`26` guías), `redes/data/guias-avanzadas.json` (`8` integradores + certamen A/B), `redes/data/vlsm-practica.json`, `redes/data/tcp-retardo-diagnostico.json`, `redes/figuras/` (`16` figuras propias).
- **Retiro del simulador:** confirmado (`npm run test:redes:unit` → **0 artefactos del simulador**; la práctica vigente es de mesa, lectura y diagnóstico sobre SVG/HTML independientes sin WASM).

## Mapa ordenado de prerrequisitos (base reutilizada vs. ampliación)

| Orden | Tema | Dónde se explica hoy | Dónde se aplica / figura | Cómo se evalúa | Estado / ampliación |
| ---: | --- | --- | --- | --- | --- |
| 1 | **VLSM y subredes IPv4** *(base)* | `M03 · C1–C4` | `redes/data/vlsm-practica.json`, `bloques-ipv4.svg`, `misma-subred.svg` | Certamen M03 + guías 19–24 | Base existente (reutilizada) |
| 2 | **Capa física, medios y retardos** | `M01 · C2` | `medio-fibra-optica.webp`, `tcp-retardo-diagnostico.json` | Guía 1–2 + **W2** | **Ampliado en W2** (fórmulas de retardo con unidades) |
| 3 | **Ethernet, aprendizaje MAC, VLAN y STP** | `M02 · C1–C2`, `M05 · C1–C4` | `primera-lan.svg`, `arp-y-ping.svg`, `vlan-y-troncal.svg` | Tabla MAC incompleta + diagrama de estado STP (**W2**) | **Ampliado en W2** (`stp-redundancia.svg`) |
| 4 | **TCP/UDP, DNS, HTTP y TLS** | `M06 · C3` (DNS) + `tcp-retardo-diagnostico.json` (TCP) | `tcp-handshake.svg`, `dhcp-dora.svg`, `capas-encapsulacion.svg` | Cronograma pérdidas/cwnd + decisión TCP/UDP + DNS vs HTTP (**W3**) | **Ampliado en W3** |
| 5 | **Rutas estáticas, OSPF y BGP** | `M04 · C1–C4` (estáticas y retorno) | `seleccion-ruta.svg`, `rutas-retorno.svg` | Tabla de rutas, prefijo más específico y retorno (**W4**) | **Ampliado en W4** |
| 6 | **NAT, ACL y firewall (segmentación defensiva)** | `guias.json` + `orden-acl.svg` | Matriz permitido/denegado redes ficticias + invitados (**W4**) | Evaluación de reglas y políticas (**W4**) | **Ampliado en W4** |
| 7 | **Wi‑Fi (cobertura, capacidad, plano)** | *(Ausente en catálogo base)* | Plano SVG + 3 incidentes sintéticos (**W5**) | Protocolo de pruebas de menor a mayor alcance (**W5**) | **Nuevo en W5** |
| 8 | **Certamen escrito A/B (sin simulador)** | `guias-avanzadas.json` (A/B) | Diagramas reutilizados (**W6**) | Formas A/B con preguntas abiertas y rúbrica (**W6**) | **Ampliado en W6** |
| 9 | **Redes en la práctica (módulo opcional final)** | *(Sin archivo `03b` en checkout local)* | 12 encargos originales ordenados por dificultad + SVG + evaluación integradora (**W7**) | Pautas y rúbrica integradora (**W7**) | **Nuevo en W7** (nota explícita sobre ausencia de `03b`) |

## Verificación de rutas base

- `npm run test:redes:unit` → **PASS** (`8` módulos, `32` clases, `26` guías, `8` integradores, certamen A/B coherente, `0` artefactos del simulador).
- Se preservan todos los IDs (`redes-m01`…`redes-m08`, `redes-m01-l1`…`redes-m08-l4`), progreso y lectura offline.
