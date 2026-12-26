# Informe de entrega · Curso Redes de computadoras

- **Rama:** `redes-curso-completo` (creada desde `tel-335-curso-completo`, verificando ancestro `e93c8d2`).
- **Publicación:** solo commits locales; sin `push` ni `merge`.
- **Cambio ajeno preservado:** `docs/AUDITORIA_M1_M12.md` se mantuvo intacto y fuera de todos los commits.
- **Estado de tiempos:** los **25–30 min por clase** (y 35–45 min por certamen) son **planificación orientativa** hasta contar con un piloto humano.

## 1. Commits locales por encargo

| Encargo | SHA | Descripción |
|---|---|---|
| 0 | `789f363` | Integración del curso independiente, motor `RedesEngine`, evaluador `RedesGrader` y contrato versionado |
| 1 | `e1bb075` | Módulo 1 · Tu primera LAN y certamen *Conecta una sala de clases* |
| 2 | `30a911c` | Módulo 2 · Qué ocurre al enviar un ping y certamen *Sigue un paquete* |
| 3 | `09fb3f1` | Módulo 3 · IPv4 y subredes y certamen *Direcciona dos laboratorios* |
| 4 | `c2edd7d` | Módulo 4 · Puerta de enlace y rutas y certamen *Une dos sedes* |
| 5 | `eb2aa0e` | Módulo 5 · VLAN y enlaces troncales y certamen *Separa dos departamentos* |
| 6 | `ee62984` | Módulo 6 · DHCP y DNS y certamen *Habilita una sala nueva* |
| 7 | `91f5b0f` | Módulo 7 · IPv6 en una LAN y certamen *Activa IPv6 en una LAN existente* |
| 8 | `0eb8f50` | Módulo 8 · Diagnóstico integrado y certamen *Recupera una oficina* (A/B) |
| 9 | *(este commit)* | Validación integral `tools/test-redes.mjs`, correcciones JSON en M06/M08, capturas e informe final |

## 2. Enlaces internos del curso (8 módulos · 32 clases · 8 certámenes)

- Portada del curso: `#redes-bienvenida`
- Laboratorio libre: `#redes-laboratorio`
- Boceto LAN conservado (Aplicación web): `#tel335-simulador-red`

| Módulo | Clases (25–30 min planificados) | Certamen de laboratorio (40/30/30) |
|---|---|---|
| M01 · Tu primera LAN | `#redes-m01-l1`, `#redes-m01-l2`, `#redes-m01-l3`, `#redes-m01-l4` | `#redes-m01-lab` · Conecta una sala de clases |
| M02 · Qué ocurre al enviar un ping | `#redes-m02-l1`, `#redes-m02-l2`, `#redes-m02-l3`, `#redes-m02-l4` | `#redes-m02-lab` · Sigue un paquete |
| M03 · IPv4 y subredes | `#redes-m03-l1`, `#redes-m03-l2`, `#redes-m03-l3`, `#redes-m03-l4` | `#redes-m03-lab` · Direcciona dos laboratorios |
| M04 · Puerta de enlace y rutas | `#redes-m04-l1`, `#redes-m04-l2`, `#redes-m04-l3`, `#redes-m04-l4` | `#redes-m04-lab` · Une dos sedes |
| M05 · VLAN y enlaces troncales | `#redes-m05-l1`, `#redes-m05-l2`, `#redes-m05-l3`, `#redes-m05-l4` | `#redes-m05-lab` · Separa dos departamentos |
| M06 · DHCP y DNS | `#redes-m06-l1`, `#redes-m06-l2`, `#redes-m06-l3`, `#redes-m06-l4` | `#redes-m06-lab` · Habilita una sala nueva |
| M07 · IPv6 en una LAN | `#redes-m07-l1`, `#redes-m07-l2`, `#redes-m07-l3`, `#redes-m07-l4` | `#redes-m07-lab` · Activa IPv6 en una LAN existente |
| M08 · Diagnóstico integrado | `#redes-m08-l1`, `#redes-m08-l2`, `#redes-m08-l3`, `#redes-m08-l4` | `#redes-m08-lab` · Recupera una oficina (Variantes A y B) |

## 3. Matriz de pruebas de los 8 certámenes (`tools/test-redes.mjs`)

| Certamen | Solución correcta | Alternativa válida | Parcial / error típico verificado |
|---|---|---|---|
| M01 · Conecta una sala de clases | `100/100` ✅ | Cualquier puerto libre de Switch-0 ✅ | Inicial / PC-3 desconectado: rechaza ✅ |
| M02 · Sigue un paquete | `100/100` ✅ | — | Sin reparar o sin evidencias (`70/100`): rechaza sin evidencia completa / sin reparación ✅ |
| M03 · Direcciona dos laboratorios | `100/100` (`/26` + `/27`) ✅ | `100/100` (`/26` + `.128/26`) ✅ | Solapado (`10.20.0.0/24` en ambos) aunque pasen pings: **rechaza** (`cPts=15 < 20`) ✅ |
| M04 · Une dos sedes | `100/100` (bidireccional) ✅ | — | Solo ruta de ida (`45/100`): **rechaza** ✅ |
| M05 · Separa dos departamentos | `100/100` (troncal `10,20`) ✅ | — | Quitar VLAN 20 del troncal corta solo VLAN 20 y rechaza (`65/100`); desconectar PC rechaza (`65/100`) ✅ |
| M06 · Habilita una sala nueva | `100/100` (DHCP + DNS) ✅ | — | IP manual no acredita DHCP (`65/100`); IP OK sin registro DNS rechaza (`80/100`) ✅ |
| M07 · Activa IPv6 en una LAN existente | `100/100` (comprimida) ✅ | `100/100` (expandida equivalente) ✅ | IPv6 duplicada canónica (DAD): **rechaza** (`60/100`) ✅ |
| M08 · Recupera una oficina | A: `100/100` · B: `100/100` ✅ | Dos variantes equivalentes A/B ✅ | A inicial (`15/100`) y B inicial (`15/100`): rechazan ✅ |

## 4. Pruebas del repositorio ejecutadas y resultados

| Prueba | Resultado |
|---|---|
| `node tools/test-redes.mjs` | ✅ 8 módulos, 32 clases (6 bloques, 25–30 min planificados), 8 evaluadores, Chromium E2E (portada, `Redes: 1/32`, 8 certámenes, lab libre, `#tel335-simulador-red`, persistencia `100/100`, tema oscuro `coal`, móvil `390 px` sin overflow, 0 errores) |
| `node tools/test-net-sim.mjs` | ✅ Motor `NetSimEngine` + Chromium 1280/390 del boceto LAN inicial intactos (0 errores) |
| `npm run test:budget` | ✅ `shell=1411.8 KB / 1536 KB`, **núcleo JS `119.7 KB / 120 KB`** |
| `npm run test:sw` | ✅ `shell=71`, `1466922 bytes` (< 1.5 MB), `data=150` |
| `npm run test:stamp` | ✅ `18` referencias en `index.html` y `150` en `assetHashes` |
| `npm run test:manifest` | ✅ `165` capítulos, `376` ejercicios |
| `npm run test:xss` | ✅ OK |
| `npm run test:a11y` | ✅ `91` scripts sin errores de sintaxis; `test-html-sinks` OK (`172` escrituras HTML, `61` propias) |
| `npm run check:links` | ✅ `165` capítulos, `0` enlaces rotos |
| `npm run test:aplicacion-web` | ✅ `test-tel335.mjs` + `check-tel335-bias.mjs --check` OK |

## 5. Capturas verificadas

- Escritorio (1280×800): [`docs/capturas/redes-m01-lab-1280.png`](capturas/redes-m01-lab-1280.png)
- Móvil (390×844): [`docs/capturas/redes-m01-lab-390.png`](capturas/redes-m01-lab-390.png)

## 6. Pendientes explícitos

1. **Piloto humano de duración:** los 25–30 min planificados por clase y 35–45 min por certamen deben contrastarse con estudiantes reales.
2. **Migración futura a Rust/WebAssembly:** `js/redes-engine.js` y `js/redes-grader.js` exponen contratos JSON puros sin DOM para portarse una vez validado el uso con estudiantes.
3. **Publicación en GitHub:** pendiente de autorización explícita (todos los commits permanecen locales).
