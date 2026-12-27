# Entrega: Migración de los 8 laboratorios de Redes a Rust/WASM (v2)

- **Rama local:** `redes-labs-wasm` (creada desde `main` @ `0bb2f2b`)
- **Publicación:** pendiente de autorización explícita (sin `push` ni `merge` a `main`).
- **Archivo ajeno preservado:** `docs/AUDITORIA_M1_M12.md` (sin modificar ni incluir en commits).
- **Contrato:** `contractVersion = 2` (rúbrica 40 funcionamiento / 30 restricciones / 30 evidencias = 20 práctica + 10 interpretación).

## Estado por encargo y tabla resumen

| Encargo / Lab | Ruta | Commit local | Capacidades WASM v2 | Caso parcial | Caso completo | Resultado local |
|---|---|---|---|---|---|---|
| **0 · Evaluador y panel compartidos** | Todos los labs | `e57199e` | `LabEngineV2`, C-ABI v2, evaluación no destructiva (clon interno), estados `Completado`/`Pendiente`/`Bloqueado`, `«Comprobar avance»`, `activityVersion`, error recuperable sin fallback JS | — | — | ✅ `node --check`, `test:budget`, `test:sw`, `test:stamp`, `test:redes:unit`, guard Chromium v1→v2 |
| **1 · M01 Conecta una sala de clases** | `#redes-m01-lab` | `25d68ef` | Cableado en cualquier puerto libre (`Fa0/7`), mensajes dinámicos `Falta conectar PC-3` / `Revisa la dirección o el prefijo de PC-2` / `Falta ejecutar la prueba de conectividad` | `PC-3` desconectado (`Bloqueado`) | 3 PCs en `/24` + `Fa0/7` + recarga + 2 pings → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **2 · M02 Sigue un paquete** | `#redes-m02-lab` | `65aaecb` | `arpCache`/`macTable` serializados, consola `arp -a` / `show mac address-table`, `evaluate_json` no destructivo, evidencia con `topologyRev` | 1.º ping ARP → `80/100`; quiz solo rechazado | 1.º ping ARP + 2.º ping caché hit → `100/100`; mutación marca `Obsoleta` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **3 · M03 Direcciona dos laboratorios** | `#redes-m03-lab` | `1111884` | Validación VLSM de los 4 hosts dentro de `10.20.0.0/24`, capacidad A≥50 / B≥25, solape rechazado aunque haya ping | Plan válido sin evidencia → `70–80%` | Plan equivalente (`.0/26` + `.128/27`) + pings → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **4 · M04 Une dos sedes** | `#redes-m04-lab` | `9868c89` | Interfaces de router, LPM real (`route_ipv4`) ida y retorno, códigos `NO_ROUTE` / `NEXT_HOP_UNREACHABLE` / `NO_RETURN` | Ruta solo en R-Norte → `NO_RETURN` | Interfaces UP + rutas ida/retorno + `show ip route` + ping bidireccional → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **5 · M05 Separa dos departamentos** | `#redes-m05-lab` | `c461bdd` | Puertos acceso/troncal/VLAN permitidas, panel agrupado en `Acceso` / `Troncal` / `Pruebas`, señala `lnk-trunk` | Sin VLAN 20 en troncal → VLAN 10 OK, `lnk-trunk` pendiente | VLAN 10 y 20 OK + aislamiento probado → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **6 · M06 Habilita una sala nueva** | `#redes-m06-lab` | `e0d7abc` | DHCP (`ipSource: "dhcp"` vs manual), DNS (`nslookup`), mensajes exactos sin concesión / sin resolver / dirección incorrecta | IP manual rechazada; DNS vacío o erróneo | DHCP en ambos clientes + registro A + `ping` + `nslookup` → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **7 · M07 Activa IPv6 en una LAN** | `#redes-m07-lab` | `b6a7abe` | Canonicalización IPv6, DAD duplicados comprimida/expandida, NDP `NS`/`NA` + `ICMPv6`, doble pila IPv4 | Duplicado DAD inicial (`Bloqueado`) | IPv6 expandida única + `ping6` + `ping` IPv4 → `100/100` | Pendiente `cargo test` + E2E con `.wasm` v2 |
| **8 · M08 Recupera una oficina (A y B)** | `#redes-m08-lab` | `b06a8e0` | Variantes A y B persistidas al recargar, DNS `Bloqueado` si falla L2/SRV, informe libre con pauta separada, regresión tras `100%` | Variante A con DNS `Bloqueado` | Variante A y B completas (`100/100`); regresión mantiene aislamiento | Pendiente `cargo test` + E2E con `.wasm` v2 |

## Verificaciones ejecutadas localmente (Windows, sin `rustc`)

1. **Presupuestos y contratos del libro:**
   - `npm run test:budget` → ✅ `shell=1442.7 KB / 1536 KB`, `núcleo JS=119.7 KB / 120 KB`.
   - `npm run test:sw` → ✅ `shell=73`, `1499721 bytes` (sin cambios).
   - `npm run test:stamp` → ✅ `20` referencias en `index.html`, `150` en `assetHashes`.
   - `npm run test:redes:unit` → ✅ `8` módulos, `32` clases, `8` certámenes.
   - `npm run test:xss` → ✅ saneamiento intacto.
   - `node --check` sobre `js/redes-wasm-bridge.js`, `js/redes-route.js`, `js/redes-lab-view.js`, `tools/test-redes-labs-wasm.mjs` → ✅ sin errores.
   - Chequeo estático Rust (`lib.rs` y `engine_v2.rs`): `0` desbalances de llaves/paréntesis/corchetes y `0` discrepancias en `format!`.
2. **Laboratorio libre en Chromium (`REDES_BASE_PREFIX=/LibroInteractivo/ node tools/test-redes-wasm-e2e.mjs`):**
   - ✅ Carga bajo demanda (`0` descargas `.wasm` en `#portada`).
   - ✅ `HTTP 200 application/wasm` (`142,490 bytes`), `Motor: Rust/WASM (v1)`, `jsFallbackErrors: 0`.
   - ✅ Benchmark 50 repeticiones (Chromium `141.0.7390.37`): `pingColdArp` mediana `0.1 ms` (WASM) vs `0.5 ms` (JS); `pingWarmCache` mediana `0.1 ms` (WASM) vs `0.3 ms` (JS).
3. **Protección v1→v2 en Chromium (`#redes-m01-lab` con binario v1 actual):**
   - ✅ Muestra alerta recuperable (`[role="alert"]`), botón **«Reintentar carga»** (`#rlab-retry-wasm`) y **`RedesGrader.gradeLab` no se ejecuta** (`false`).

## Pendiente (bloqueo de entorno local)

En este equipo Windows **no están instalados `rustc`, `cargo`, `rustup` ni `wasm-pack`**. Por eso **no se ejecutaron localmente**:

- `cargo test --locked` (unitarios v1 + los 8 tests v2 en `rust/redes-wasm/src/engine_v2.rs`).
- Recompilación de `assets/redes_wasm.wasm` con Rust `1.82.0` fijada (`--locked --target wasm32-unknown-unknown`).
- Ejecución de `tools/test-redes-labs-wasm.mjs` contra el binario `.wasm` v2 recién compilado y generación de las capturas:
  - `test-results/redes-labs-wasm/panel-partial-m01.png`
  - `test-results/redes-labs-wasm/panel-blocked-m08.png`
  - `test-results/redes-labs-wasm/panel-complete-m01.png`
  - `test-results/redes-labs-wasm/panel-mobile-390.png`

El workflow [`.github/workflows/redes-wasm.yml`](../.github/workflows/redes-wasm.yml) ya quedó actualizado para compilar el binario v2, ejecutar `cargo test --locked`, correr `test-redes-wasm-e2e.mjs` y `test-redes-labs-wasm.mjs` bajo `/LibroInteractivo/` y subir las capturas como artefacto `redes-labs-panel-shots`.

### Para cerrar la compilación y el E2E en CI

Cuando autorices publicar la **rama de feature `redes-labs-wasm`** (sin tocar `main`):

```powershell
git push -u origin redes-labs-wasm
# o hacia el remoto real de GitHub:
# git push https://github.com/nicojjl/LibroInteractivo.git redes-labs-wasm
```

Y luego lanzar `redes-wasm.yml` sobre `redes-labs-wasm` (con `workflow_dispatch`), descargar `redes_wasm.wasm` y las capturas, e incorporarlo tras confirmar el verde antes de fusionar a `main`.
