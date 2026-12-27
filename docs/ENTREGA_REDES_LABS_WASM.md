# Entrega: Migración de los 8 laboratorios de Redes a Rust/WASM (v2)

- **Rama:** `redes-labs-wasm` (creada desde `main` @ `0bb2f2b`, lista para revisión/merge a `main`).
- **Archivo ajeno preservado:** `docs/AUDITORIA_M1_M12.md` (intacto y fuera de todos los commits).
- **Binario WASM v2:** `assets/redes_wasm.wasm` (`343,955 bytes`, SHA-256 `64BC0AFB678B2B6D0593611696BB639664FB1215825FA7F5F1743C912D876785`, compilado `--locked` con Rust `1.82.0` en la ejecución [`52050631553`](https://github.com/nicojjl/LibroInteractivo/actions/runs/52050631553)).
- **Contrato:** `contractVersion = 2` (rúbrica 40 funcionamiento / 30 restricciones / 30 evidencias = 20 práctica + 10 interpretación).

## Tabla resumen verificada

| Encargo / Lab | Ruta | Commit | Capacidades WASM v2 | Caso parcial | Caso completo | Resultado Chromium (`jsFallback=0`) |
|---|---|---|---|---|---|---|
| **0 · Evaluador y panel compartidos** | Todos los labs | `e57199e` | `LabEngineV2`, C-ABI v2, evaluación no destructiva (clon interno), estados `Completado`/`Pendiente`/`Bloqueado`, `«Comprobar avance»`, `activityVersion`, error recuperable sin fallback JS | Guard v1→v2 probado | — | ✅ OK |
| **1 · M01 Conecta una sala de clases** | `#redes-m01-lab` | `25d68ef` | Puerto libre alternativo (`Fa0/7`), mensajes `Falta conectar PC-3` / `PC-2` / prueba pendiente | `PC-3` desconectado (`0%`, 3 bloqueados) | 3 PCs `/24` + `Fa0/7` + recarga + 2 pings → `100/100` | ✅ OK |
| **2 · M02 Sigue un paquete** | `#redes-m02-lab` | `65aaecb` | `arpCache`/`macTable`, consola `arp -a` / `show mac address-table`, evidencia ligada a `topologyRev` | 1.º ping ARP → `90%` (quiz marcado); quiz solo rechazado | 1.º ping ARP + 2.º ping caché hit → `100%`; mutación marca `Obsoleta` | ✅ OK |
| **3 · M03 Direcciona dos laboratorios** | `#redes-m03-lab` | `1111884` | Validación VLSM de los 4 hosts en `10.20.0.0/24`, A≥50 / B≥25, solape rechazado | Plan válido sin evidencia → parcial | Plan equivalente (`.0/26` + `.128/27`) + pings → `100/100` | ✅ OK |
| **4 · M04 Une dos sedes** | `#redes-m04-lab` | `9868c89` | Interfaces router, LPM real (`route_ipv4`) ida/retorno, `NO_RETURN` | Ruta solo ida → `NO_RETURN` | Interfaces UP + rutas ida/retorno + `show ip route` + bidir → `100/100` | ✅ OK |
| **5 · M05 Separa dos departamentos** | `#redes-m05-lab` | `c461bdd` | Puertos acceso/troncal/VLAN, panel `Acceso`/`Troncal`/`Pruebas`, señala `lnk-trunk` | Sin VLAN 20 → VLAN 10 OK, `lnk-trunk` pendiente | VLAN 10 y 20 OK + aislamiento probado → `100/100` | ✅ OK |
| **6 · M06 Habilita una sala nueva** | `#redes-m06-lab` | `e0d7abc` | DHCP (`ipSource: "dhcp"` vs manual), DNS `nslookup`, invalidación al cambiar DNS | IP manual rechazada; DNS vacío/erróneo; DHCP `rev #3` → `94%` tras editar DNS | DHCP vigente + registro A + `ping` + `nslookup` → `100/100` | ✅ OK |
| **7 · M07 Activa IPv6 en una LAN** | `#redes-m07-lab` | `b6a7abe` | Canonicalización IPv6, DAD comprimida/expandida, NDP + `ICMPv6`, doble pila | Duplicado DAD inicial (`Bloqueado`) | IPv6 expandida única + `ping6` + `ping` IPv4 → `100/100` | ✅ OK |
| **8 · M08 Recupera una oficina (A y B)** | `#redes-m08-lab` | `b06a8e0` | Variantes A y B persistentes al recargar, DNS `Bloqueado`, informe libre con pauta, regresión | Variante A con DNS `Bloqueado` (`15%`, 2 bloqueados) | Variantes A y B `100/100`; regresión mantiene aislamiento | ✅ OK |
| **Móvil `390 px`** | `#redes-m01-lab` | `b06a8e0` | Panel `«Comprobar avance»` adaptable | — | `0 px` de desbordamiento horizontal | ✅ OK |

## Verificaciones finales

- **`cargo test --locked` (Rust `1.82.0`, run [`52050631553`](https://github.com/nicojjl/LibroInteractivo/actions/runs/52050631553)):** ✅ `12 passed; 0 failed`.
- **Laboratorio libre (`REDES_BASE_PREFIX=/LibroInteractivo/ node tools/test-redes-wasm-e2e.mjs`):** ✅ carga bajo demanda (`0` descargas en `#portada`), `HTTP 200 application/wasm` (`343,955 B`), `jsFallbackErrors: 0`. Benchmark 50 corridas (Chromium `141.0.7390.37`): `pingColdArp` mediana **`0.1 ms` (WASM)** vs **`0.5 ms` (JS)**; `pingWarmCache` mediana **`0.1 ms` (WASM)** vs **`0.4 ms` (JS)**.
- **8 laboratorios + M08 A/B + móvil `390 px` (`REDES_BASE_PREFIX=/LibroInteractivo/ node tools/test-redes-labs-wasm.mjs`):** ✅ **100% OK en 16 s**, con `RedesEngine` y `RedesGrader` envenenados (`0` fallbacks JS).
- **Presupuestos:** `test:budget` (`shell=1442.7 KB / 1536 KB`, `núcleo JS=119.7 KB / 120 KB`), `test:sw` (`1499721 bytes`), `test:stamp` (`20` refs / `150` hashes) — ✅ todos OK.
