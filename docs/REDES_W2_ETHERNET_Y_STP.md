# Redes · W2: Medios, Ethernet, STP y retardos

- **SHA de partida:** `0186f1d` (`main`)
- **Figura original:** [stp-redundancia.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/stp-redundancia.svg) *(reutilizable sin WASM; estados diferenciados por trazo punteado/sólido + etiquetas `FWD`, `BLK`, `✕ CAÍDO` además del contraste)*

## 1. Aprendizaje MAC desde tabla vacía (`SW1`)

Equipos: `PC-A (AA:AA)` en `Fa0/1`, `PC-B (BB:BB)` en `Fa0/2`, `PC-C (CC:CC)` en `Fa0/3`.

| Paso | Trama que llega | Acción del switch | Tabla MAC tras el paso |
| ---: | --- | --- | --- |
| 0 | *(Inicio)* | Tabla vacía | `{}` |
| 1 | `AA:AA → BB:BB` por `Fa0/1` | Aprende `AA:AA → Fa0/1`. Como no conoce `BB:BB`, **inunda** (*flood*) por `Fa0/2` y `Fa0/3` (nunca vuelve por `Fa0/1`). | `AA:AA: Fa0/1` |
| 2 | `BB:BB → AA:AA` por `Fa0/2` | Aprende `BB:BB → Fa0/2`. Conoce `AA:AA`, así que reenvía **unicast** solo por `Fa0/1`. | `AA:AA: Fa0/1`, `BB:BB: Fa0/2` |
| 3 | `CC:CC → AA:AA` por `Fa0/3` | Aprende `CC:CC → Fa0/3` y reenvía **unicast** solo por `Fa0/1`. | `AA:AA: Fa0/1`, `BB:BB: Fa0/2`, `CC:CC: Fa0/3` |

## 2. Enlace físico vs. VLAN vs. subred

| Capa | Concepto | Qué define | Ejemplo |
| --- | --- | --- | --- |
| 1 (Física) | Enlace físico | Medio (cobre/fibra), velocidad y estado `up/down` | Cable UTP Cat6 `Fa0/1` a `1 Gbps` |
| 2 (Enlace) | VLAN | Dominio de broadcast lógico en switches | `VLAN 10` (Docentes), `VLAN 20` (Invitados) |
| 3 (Red) | Subred IPv4/IPv6 | Dirección lógica y alcance local antes de usar router | `10.10.10.0/24` y `10.10.20.0/24` |

## 3. Redundancia y caída de enlace con STP (`stp-redundancia.svg`)

- **Estado normal:** `SW1` es *Root Bridge*. El enlace `SW2–SW3` queda en `BLK` (punteado) para cortar el bucle de capa 2 (sin STP las tramas de broadcast girarían indefinidamente saturando la CPU/enlaces).
- **Caída de `SW1–SW2`:** `SW2` detecta la pérdida de BPDUs/enlace, STP elimina el bloqueo y transiciona `SW2 Gi0/2` a **`FWD`**. El tráfico circula por `SW1 → SW3 → SW2` sin bucles (y se renuevan entradas MAC afectadas).

## 4. Cálculo de retardos con unidades (Python 3.12)

$$d_{\text{total}} = d_{\text{tx}} + d_{\text{prop}} + d_{\text{proc}} + d_{\text{cola}} = \frac{L\text{ [bits]}}{R\text{ [bps]}} + \frac{d\text{ [m]}}{v\text{ [m/s]}} + d_{\text{proc}} + d_{\text{cola}}$$

| Escenario | $d_{\text{tx}}$ | $d_{\text{prop}}$ | $d_{\text{proc}}$ | $d_{\text{cola}}$ | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| LAN fibra `1 Gbps`, `1500 B`, `300 m` | `0.0120 ms` | `0.0015 ms` | `0.02 ms` | `0.00 ms` | **`0.0335 ms`** |
| LAN cobre `100 Mbps`, `1500 B`, `100 m` | `0.1200 ms` | `0.0005 ms` | `0.05 ms` | `0.10 ms` | **`0.2705 ms`** |
| WAN fibra `10 Mbps`, `1500 B`, `200 km` | `1.2000 ms` | `1.0000 ms` | `0.00 ms` | `0.00 ms` | **`2.2000 ms`** |
| **Evaluación:** `1250 B`, `50 Mbps`, `60 km` | **`0.2000 ms`** | **`0.3000 ms`** | `0.10 ms` | `0.20 ms` | **`0.8000 ms`** |

## 5. Evaluación con pauta (100 pts)

1. **Tabla MAC incompleta (35 pts):** con la tabla `{AA:AA → Fa0/1}` y una trama `DD:DD → AA:AA` que entra por `Fa0/4`, indica (a) qué aprende (`DD:DD → Fa0/4`, 15 pts), (b) por qué puerto sale (solo `Fa0/1`, unicast, 15 pts), y (c) qué ocurre si luego llega `AA:AA → EE:EE` (flood por `Fa0/2`, `Fa0/3`, `Fa0/4`, 5 pts).
2. **Retardo con unidades (35 pts):** calcula $d_{\text{total}}$ para `1250 B`, `50 Mbps`, `60 km`, $v = 2\times10^8$ m/s, `proc=0.1 ms`, `cola=0.2 ms`. Conversión `1250 B = 10 000 bits` (10 pts), `tx = 0.20 ms` (10 pts), `prop = 0.30 ms` (10 pts), total `0.80 ms` (5 pts).
3. **Diagnóstico sobre `stp-redundancia.svg` (30 pts):** si se desconecta `SW1–SW2` y las tramas de `PC-A` en `SW2` no llegan a `SW1` durante 30–50 s en STP clásico (802.1D), explica qué puerto está cambiando de estado (`SW2 Gi0/2: BLK → FWD`, 15 pts) y por qué **no** debes quitar STP dejando los tres enlaces en `FWD` (bucle de broadcast, 15 pts).
