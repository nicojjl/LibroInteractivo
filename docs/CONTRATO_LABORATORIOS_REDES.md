# Contrato de curso y laboratorios · Redes de computadoras

## 1. Estructura curricular (8 módulos · 32 clases · 8 certámenes)

Cada clase planifica **25–30 minutos** (**planificación orientativa; pendiente de validación mediante piloto humano**).
Secuencia común obligatoria de cada clase:

1. **Situación breve** (`situation`): problema concreto en una red ficticia (RFC 2606 `.example`, RFC 5737 / RFC 1918 / RFC 3849).
2. **Diagrama SVG o topología interactiva** (`visual`): diagrama SVG propio con alternativa textual equivalente y enlace directo al laboratorio del módulo.
3. **Demostración** (`demo`): comandos y salidas en texto monoespaciado explicando **qué dato conviene buscar** en cada línea.
4. **Práctica guiada** (`guided`): pasos accionables para comprobar el concepto en el simulador.
5. **Reto sin guía** (`challenge`): tarea autónoma con pista y solución razonada ocultas bajo `<details>`.
6. **Cierre con evidencia** (`closing`): pregunta de verificación rápida con retroalimentación diferenciada y lista de evidencias esperadas.

| Módulo | Título | Clases (4) | Certamen de laboratorio (100 pts) |
|---|---|---|---|
| M01 | Tu primera LAN | Dispositivos y puertos · Cableado · IPv4 y máscara · Primer ping | `#redes-m01-lab` · Conecta una sala de clases |
| M02 | Qué ocurre al enviar un ping | Tramas y MAC · Aprendizaje del switch · ARP · ICMP | `#redes-m02-lab` · Sigue un paquete |
| M03 | IPv4 y subredes | Prefijo · Red y broadcast · Rangos utilizables · Reparto de bloque | `#redes-m03-lab` · Direcciona dos laboratorios |
| M04 | Puerta de enlace y rutas | Local vs. remoto · Interfaces de router · Rutas conectadas y estáticas · Diagnóstico del retorno | `#redes-m04-lab` · Une dos sedes |
| M05 | VLAN y enlaces troncales | Dominios de broadcast · Puertos de acceso · Troncales · Diagnóstico | `#redes-m05-lab` · Separa dos departamentos |
| M06 | DHCP y DNS | Manual vs. automática · DHCP local · DNS · Diagnóstico por capas | `#redes-m06-lab` · Habilita una sala nueva |
| M07 | IPv6 en una LAN | Formato y compresión · `/64` y link-local · Descubrimiento de vecinos · Doble pila | `#redes-m07-lab` · Activa IPv6 en una LAN existente |
| M08 | Diagnóstico integrado | Inventario · Hipótesis · Reparación por capas · Pruebas de regresión | `#redes-m08-lab` · Recupera una oficina (A/B) |

## 2. Formato de escenario versionado (`schemaVersion: 1`)

```json
{
  "schemaVersion": 1,
  "id": "redes-mXX-lab",
  "moduleId": "redes-mXX",
  "code": "MXX · Certamen",
  "title": "Título del laboratorio",
  "estimatedMinutes": 35,
  "timeNote": "Planificación orientativa (pendiente de piloto humano)",
  "brief": "Consigna concreta del problema.",
  "variants": [{ "id": "A", "label": "Variante A", "initialTopology": {} }],
  "initialTopology": { "version": 2, "nodes": [], "links": [] },
  "capabilities": {
    "addPc": true,
    "addSwitch": true,
    "addRouter": false,
    "addServer": false,
    "vlans": false,
    "dhcpDns": false,
    "ipv6": false
  },
  "objectives": ["Objetivo verificable 1"],
  "evidencePrompts": [
    { "id": "ev-1", "prompt": "Pregunta de evidencia", "options": [], "correct": "a", "hint": "..." }
  ],
  "rubric": {
    "functioning": { "points": 40, "label": "Funcionamiento" },
    "constraints": { "points": 30, "label": "Restricciones de red" },
    "evidence": { "points": 30, "label": "Evidencias de verificación" }
  },
  "referenceSolution": {
    "summary": "Resumen técnico",
    "steps": ["Paso 1"],
    "expectedOutput": "Salida esperada"
  }
}
```

## 3. Interfaz desacoplada (preparada para Rust / WebAssembly)

- **`window.RedesEngine` (`js/redes-engine.js`)**: funciones puras sobre JSON serializable (`createState`, `addNode`, `connectNodes`, `removeNode`, `removeLink`, `updateNode`, `updateLink`, `setStaticRoute`, `runDhcpLease`, `resolveDns`, `tracePing`, `tracePing6`, `stepSimulation`, `resetSimulation`, `runCommand`). No toca el DOM ni `localStorage`.
- **`window.RedesGrader` (`js/redes-grader.js`)**: evaluador determinista puro `gradeLab(lab, attemptState, evidenceAnswers)` que devuelve `{ total, passed, sections: { functioning, constraints, evidence }, checks: [...] }`.
- **Estado persistido del curso:**
  - `pybook_redes_progress_v1`: arreglo de IDs de lecciones y certámenes completados.
  - `pybook_redes_labs_v1`: mapa `{ [labId]: { variantId, topology, evidence, freeReport, submitted, lastResult, updatedAt } }`.
- **Rendimiento:** ambos módulos se cargan bajo demanda solo al entrar a `#redes-*` para mantener intacto el presupuesto de `120 KB` del núcleo JS y `1.5 MB` de `PRECACHE_SHELL`.

## 4. Subconjunto didáctico de consola (inspirado en IOS / cliente)

| Comando | Uso | Qué dato conviene revisar en la salida |
|---|---|---|
| `ping <ip\|host>` | Prueba ICMPv4 | Si resuelve ARP, si llega al gateway y si vuelve `Echo Reply` |
| `ping6 <ipv6\|host>` | Prueba ICMPv6 | Si NS/NA resuelve el vecino y si existe conflicto DAD |
| `ipconfig` | Dirección local | IP, prefijo `/N`, gateway, DNS, IPv6 y origen (`estática`/`DHCP`) |
| `arp -a` | Caché ARP | IP → MAC ya aprendidas (evita difundir otro `ARP Request`) |
| `show mac address-table` | Tabla del switch | MAC aprendida, VLAN y puerto (`Fa0/x`) |
| `show vlan brief` | VLAN del switch | Qué puertos pertenecen a cada VLAN y cuáles son troncales |
| `show ip interface brief` | Interfaces de router | Estado `up/down` e IP/prefijo de cada interfaz |
| `show ip route` | Tabla de rutas | Rutas conectadas (`C`) y estáticas (`S`) y su `via` |
| `dhcp renew` | Solicita concesión DHCP | Secuencia DORA (`DISCOVER → OFFER → REQUEST → ACK`) y parámetros |
| `nslookup <nombre>` | Consulta DNS | Qué servidor respondió y a qué IP tradujo el nombre |
| `ipv6 neighbors` | Tabla de vecinos NDP | Dirección IPv6 (canónica) → MAC y estado `REACHABLE` |
| `help` / `clear` | Utilidades | Lista rápida de comandos o limpieza de pantalla |

## 5. Rúbrica estándar de los 8 certámenes (100 pts)

- **Funcionamiento (40 pts):** conectividad real verificada extremo a extremo y servicios operativos en el motor.
- **Restricciones de red (30 pts):** cumplimiento de direccionamiento, subredes disjuntas, aislamiento VLAN, rutas bidireccionales, DHCP real (no IP manual), unicidad IPv6, etc.
- **Evidencias de verificación (30 pts):** respuestas sustentadas en salidas y eventos del simulador (pulsar «Siguiente» sin analizar evidencia no basta).
- **Solución de referencia:** accesible únicamente después de entregar el intento.
