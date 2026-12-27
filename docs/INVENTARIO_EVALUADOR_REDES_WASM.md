# Inventario del evaluador y contrato v2 — Redes de computadoras (Rust/WASM)

Rama: `redes-labs-wasm` (parte de `main` @ `0bb2f2b`, publicación pendiente).  
Cambio local ajeno preservado: `docs/AUDITORIA_M1_M12.md`.

## 1. Inventario de fuentes actuales

| Recurso | Tamaño / alcance | Rol actual |
| --- | --- | --- |
| `redes/data/labs.json` | 8 laboratorios (`M01`–`M08`, `M08` con variantes `A` y `B`) | Topologías iniciales, consignas, pautas y `evidencePrompts` (2 preguntas de interpretación por laboratorio, 10 pts). |
| `js/redes-engine.js` | `67.8 KB` | Simulación JS de referencia (L2/MAC/VLAN/trunk, IPv4/VLSM, rutas estáticas, DHCP, DNS, IPv6/NDP/ICMPv6, `evidenceLog` con `topologyRev`). |
| `js/redes-grader.js` | `321` líneas | Evaluador puro JS con rúbrica estándar **40 funcionamiento / 30 restricciones / 30 evidencias** (`20` práctica + `10` interpretación) y aprobación `total >= 70 && fPts >= 30 && cPts >= 20 && pEvPts >= 10`. |
| `rust/redes-wasm/src/lib.rs` | Base de `0bb2f2b` | Motor LAN con estado (PC, Switch, Router `Gi0/0/0..2`, Server, Cloud, cableado explícito, `PORT_BUSY`, `MEDIA_INCOMPATIBLE`, ARP/ICMP + `ARP_CACHE_HIT`, `NO_PATH`). |
| Intentos guardados (`pybook_redes_labs_v1`) | `{ variantId, topology, evidence, freeReport, lastResult, submitted }` | Persistidos por `js/redes-route.js`. Si falta `topologyRev` o `evidenceLog` en intentos antiguos, se conservan los datos y **no se acreditan** pruebas sin evidencia verificable. |

## 2. Matriz de criterios y pesos (rúbrica 40 / 30 / 30 preservada)

| Lab | Ruta | Funcionamiento (40) | Restricciones (30) | Evidencia práctica (20) | Interpretación (10) |
| --- | --- | --- | --- | --- | --- |
| M01 | `#redes-m01-lab` | `pc-1↔pc-2` (20), `pc-1↔pc-3` (20) | 3 PCs en `192.168.10.0/24` únicas (15), 3 PCs cableados (15) | ping `pc-1↔pc-2` (10), ping `pc-1↔pc-3` (10) | `m01-ev1`, `m01-ev2` |
| M02 | `#redes-m02-lab` | ping `pc-1→sw-0→pc-2` (25), 1.º ARP / 2.º caché (15) | tabla MAC `sw-0` ≥ 2 (15), misma subred (15) | ping caché vacía con ARP (10), ping con caché activa sin ARP (10) | `m02-ev1`, `m02-ev2` |
| M03 | `#redes-m03-lab` | Lab A interno (20), Lab B interno (20) | dentro de `10.20.0.0/24` y disjuntas (15), capacidad A≥50/B≥25 y hosts válidos (15) | ping Lab A (10), ping Lab B (10) | `m03-ev1`, `m03-ev2` |
| M04 | `#redes-m04-lab` | Norte→Sur (20), Sur→Norte (20) | interfaces `up` en ambos routers (15), rutas estáticas ida y retorno (15) | ping `pc-norte→pc-sur` (10), ping `pc-sur→pc-norte` (10) | `m04-ev1`, `m04-ev2` |
| M05 | `#redes-m05-lab` | VLAN 10 entre switches (20), VLAN 20 entre switches (20) | aislamiento L2 VLAN 10/20 (15), troncal `allowed=[10,20]` (15) | ping VLAN 10 (7), ping VLAN 20 (7), aislamiento fallido (6) | `m05-ev1`, `m05-ev2` |
| M06 | `#redes-m06-lab` | clientes alcanzan `srv-1` por IP (20), DNS `portal.sala.example`→`192.168.30.10` (20) | DHCP real distinto en ambos clientes (15), gw/DNS correctos (15) | DHCP renew (6), ping IP a `srv-1` (7), `nslookup` (7) | `m06-ev1`, `m06-ev2` |
| M07 | `#redes-m07-lab` | `ping6` NDP+ICMPv6 (25), continuidad IPv4 (15) | IPv6 válidas en `2001:db8:10::/64` (15), DAD sin duplicados (15) | `ping6 pc-1↔pc-2` (10), `ping pc-1↔pc-2` (10) | `m07-ev1`, `m07-ev2` |
| M08 | `#redes-m08-lab` (A y B) | Adm VLAN 10 entre switches (20), DNS `intranet.oficina.example` (20) | Visitantes VLAN 20 aislado (15), DHCP en `pc-adm2` (15) | ping Adm (5), aislamiento Vis (5), DHCP `pc-adm2` (5), `nslookup` (5) | `m08-ev1`, `m08-ev2` |

## 3. Contrato versionado v2 (`contractVersion = 2`)

```json
{
  "ok": true,
  "engine": "rust-wasm",
  "schemaVersion": 2,
  "contractVersion": 2,
  "activityVersion": "m01-v2",
  "moduleId": "redes-m01",
  "topologyRev": 3,
  "total": 65,
  "max": 100,
  "percent": 65,
  "passed": false,
  "sections": {
    "functioning": { "points": 20, "max": 40, "label": "Funcionamiento" },
    "constraints": { "points": 30, "max": 30, "label": "Restricciones de red" },
    "evidence": { "points": 15, "max": 30, "practical": 10, "practicalMax": 20, "interpretive": 5, "interpretiveMax": 10, "label": "Evidencias de verificación" }
  },
  "checks": [
    {
      "id": "m01-f-13",
      "section": "functioning",
      "group": "Conectividad",
      "status": "blocked",
      "statusLabel": "Bloqueado",
      "ok": false,
      "points": 0,
      "max": 20,
      "label": "PC-1 comunica con PC-3 por ICMP",
      "reason": "El enlace de PC-3 está desconectado y bloquea la prueba de conectividad.",
      "target": "pc-3",
      "blockedBy": "Falta conectar PC-3 al switch.",
      "hint": "Conecta cualquier puerto libre Ethernet de PC-3 hacia Switch-0."
    }
  ]
}
```

### Garantías del contrato v2
1. **Estados explícitos:** `Completado` (`completed`), `Pendiente` (`pending`), `Bloqueado` (`blocked`).
2. **Evaluación no destructiva:** `evaluate_lab` clona `LanEngine` antes de ejecutar sondas internas (`ping`, `ping6`, `resolve_dns`). Jamás modifica la topología visible, las tablas MAC, la caché ARP ni el `evidence_log`.
3. **Invalidación por `topologyRev`:** cualquier cambio de enlace, IPv4, prefijo, gateway, DNS, VLAN, troncal, ruta estática, interfaz, DHCP o IPv6 incrementa `topologyRev`. Las evidencias de revisiones anteriores pasan automáticamente a `Pendiente` con aviso de obsolescencia.
4. **Prohibición de fallback silencioso:** en laboratorios migrados, si `redes_wasm.wasm` no carga, la vista muestra un estado recuperable con botón **«Reintentar carga de Rust/WASM»** y bloquea la entrega/guardado de nota con otro motor.
5. **Diferencia intencional JS vs Rust documentada:** en `M01`–`M08` el motor Rust añade: (a) estado `Bloqueado` con `blockedBy` cuando un fallo previo impide evaluar un criterio dependiente (ej. enlace caído bloqueando ping en M01/M02, conectividad rota bloqueando DNS en M08, IPv6/DAD inválido bloqueando `ping6` en M07), (b) diagnóstico diferenciado de retorno (`NO_ROUTE`, `NEXT_HOP_UNREACHABLE`, `NO_RETURN`) en M04 y (c) separación exacta de errores DHCP/DNS en M06. Los pesos `40/30/30` y el umbral de aprobación se mantienen idénticos a `js/redes-grader.js`.
6. **Intentos antiguos:** se preserva `lastResult` histórico al abrir intentos previos sin `activityVersion`/`evidenceLog`, pero al pulsar **«Comprobar avance»** o **«Entregar»** no se acreditan pruebas prácticas ausentes.
