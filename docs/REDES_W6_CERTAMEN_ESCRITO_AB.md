# Redes · W6: Certamen escrito sin simulador (Formas A y B)

- **SHA de partida:** `8603944` (`main`)
- **Modalidad:** prueba escrita de 90 min sin simulador (`100 pts` por forma) que complementa la práctica de mesa existente en `redes/data/guias-avanzadas.json`.
- **Figuras reutilizadas:** `redes/figuras/bloques-ipv4.svg`, `rutas-retorno.svg`, `stp-redundancia.svg`, `tcp-handshake.svg`, `wifi-plano.svg`.
- **Cifras verificadas en Python 3.12** (`ipaddress` y cálculo explícito con unidades).

## 1. Estructura y rúbrica (100 pts)

| Parte | Tema | Puntaje | Criterio / aceptación de alternativas |
| --- | --- | ---: | --- |
| 1 | **VLSM sin solapamientos** | 30 | Prefijo mínimo (12), red/broadcast/rango exactos (12), verificación de no solapamiento (6). **Se acepta cualquier orden alternativo válido** que respete alineación de prefijo, capacidad requerida y cero solapamientos (ej. ubicar `/25` en `.128` y `/26` en `.0`). |
| 2 | **Cálculo de retardo con unidades** | 20 | Conversión `B → bits` (5), `d_tx` (6), `d_prop` (6), suma total exacta (3). |
| 3 | **Recorrido de tráfico (abierta)** | 25 | Identifica correctamente si el destino es local o remoto (5), MAC/ARP al destino vs. *gateway* (8), cambio de TTL/L2 al cruzar router (7), distinción DNS vs. TCP/HTTP (5). |
| 4 | **Diagnóstico con evidencia (abierta)** | 25 | Cita el dato numérico exacto que descarta al menos una causa (10), propone cambio mínimo único (8) y define prueba posterior de verificación (7). |

## 2. Forma A (`10.30.0.0/24`)

1. **VLSM (30 pts):** reparte `10.30.0.0/24` para Estudiantes (`100`), Docentes (`50`), Servidores (`20`) y Enlace R1–R2 (`2`).
   - *Pauta verificada (orden mayor→menor):*
     - Estudiantes: **`10.30.0.0/25`** (red `.0`, bc `.127`, `126` hosts)
     - Docentes: **`10.30.0.128/26`** (red `.128`, bc `.191`, `62` hosts)
     - Servidores: **`10.30.0.192/27`** (red `.192`, bc `.223`, `30` hosts)
     - Enlace: **`10.30.0.224/30`** (red `.224`, bc `.227`, `2` hosts)
   - *Alternativa aceptada:* cualquier ubicación alineada y disjunta (ej. Estudiantes `.128/25`, Docentes `.0/26`, Servidores `.64/27`, Enlace `.96/30`).
2. **Retardo (20 pts):** paquete de `1500 B`, enlace `100 Mbps`, distancia `40 km`, $v = 2\times 10^8$ m/s, `proc = 0.08 ms`, `cola = 0.12 ms`.
   - *Pauta:* `1500 B = 12 000 bits`; $d_{\text{tx}} = 0.120$ ms; $d_{\text{prop}} = 0.200$ ms; **$d_{\text{total}} = 0.520$ ms**.
3. **Recorrido de tráfico (25 pts):** un host `10.30.0.10/25` consulta `https://portal.ejemplo.cl` (`198.51.100.20`). Justifica qué cambia en las cabeceras L2/L3 al cruzar `R1`, por qué consulta ARP al *gateway* y qué confirma `dig` frente a un fallo en `:443`.
4. **Diagnóstico (`stp-redundancia.svg` + ACL, 25 pts):** tras caer `SW1–SW2`, el tráfico se interrumpe 35 s y luego vuelve; además, `Invitados` (`10.30.0.192/27` en variante) no llega a `Docentes` pero sí abre `:443` externo. Justifica qué puerto STP reconvirtió (`BLK → FWD`), qué regla mantiene el aislamiento y qué prueba posterior confirma ambas condiciones.

## 3. Forma B (`10.40.0.0/24`)

1. **VLSM (30 pts):** reparte `10.40.0.0/24` para Laboratorio (`110`), Administración (`45`), Wi‑Fi Invitados (`25`) y Enlace R1–R2 (`2`).
   - *Pauta verificada:*
     - Laboratorio: **`10.40.0.0/25`** (`.0–.127`, `126` hosts)
     - Administración: **`10.40.0.128/26`** (`.128–.191`, `62` hosts)
     - Wi‑Fi Invitados: **`10.40.0.192/27`** (`.192–.223`, `30` hosts)
     - Enlace: **`10.40.0.224/30`** (`.224–.227`, `2` hosts)
2. **Retardo (20 pts):** paquete de `1000 B`, enlace `40 Mbps`, distancia `100 km`, $v = 2\times 10^8$ m/s, `proc = 0.05 ms`, `cola = 0.15 ms`.
   - *Pauta:* `1000 B = 8 000 bits`; $d_{\text{tx}} = 0.200$ ms; $d_{\text{prop}} = 0.500$ ms; **$d_{\text{total}} = 0.900$ ms**.
3. **Recorrido de tráfico (25 pts):** un host `10.40.0.20/25` envía petición a `10.40.0.140` (otra subred en `R1`). Explica por qué el host resuelve ARP al *gateway*, qué ocurre con `TTL` y qué cambia si `R1` no tuviera ruta de retorno.
4. **Diagnóstico (`wifi-plano.svg`, 25 pts):** en el auditorio se reporta `RSSI = -52 dBm`, `48` clientes en `2.4 GHz Ch 6`, pérdida al *gateway* `18 %`, y en la oficina lateral `RSSI = -82 dBm`. Distingue ambos problemas (capacidad vs. cobertura), propone un cambio mínimo distinto para cada uno y qué medición confirma la mejora.
