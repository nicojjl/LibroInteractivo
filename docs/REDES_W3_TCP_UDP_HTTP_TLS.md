# Redes · W3: TCP, UDP, DNS, HTTP y TLS

- **SHA de partida:** `98e190d` (`main`)
- **Base reutilizada:** `redes/data/tcp-retardo-diagnostico.json` (`seq=100`, `ack=301`) y `redes/figuras/tcp-handshake.svg` (saludo de tres vías)

## 1. De la aplicación a IP y transporte (DNS ≠ HTTP)

Escenario: un estudiante abre `https://aula.ejemplo.cl/notas` con caché DNS vacía y `RTT = 20 ms` (enlace ideal, sin colas).

| Fase | Tiempo (`t`) | Protocolo / Puerto | Qué ocurre | Qué **NO** demuestra todavía |
| --- | ---: | --- | --- | --- |
| 1. Resolución DNS | `0 → 20 ms` | **UDP/53** | Traduce `aula.ejemplo.cl` → `198.51.100.20` (`A`). | Que el servidor web esté arriba o escuche en `:443`. |
| 2. Saludo TCP | `20 → 40 ms` | **TCP/443** (`SYN`, `SYN-ACK`, `ACK`) | Abre el canal confiable hacia `198.51.100.20:443`. | Que el certificado sea válido o la página exista. |
| 3. Negociación TLS 1.3 | `40 → 60 ms` | **TLS** sobre TCP | Acuerda claves cifradas y verifica identidad del dominio (`aula.ejemplo.cl`). | Qué código HTTP devolverá la ruta `/notas`. |
| 4. Petición y respuesta HTTP | `60 → 80 ms` | **HTTP** sobre TLS | Envía `GET /notas` y recibe `HTTP/2 200 OK` (o `404`/`500`). | Con caché DNS caliente baja a **`60 ms`** (3 RTT). |

*Desde la perspectiva del usuario, TLS aporta tres garantías:* **confidencialidad** (cifra el contenido), **integridad** (impide alterar bytes en tránsito sin detectarlo) y **autenticidad** (confirma que el servidor posee la clave del dominio esperado; no garantiza que el sitio sea honesto o libre de phishing si el nombre es falso).

## 2. Traza sintética de pérdida, confirmación y retransmisión (TCP)

Supuesto: `MSS = 1000 B`, `RTT = 20 ms`, cliente ya conectado (`seq = 101`, `ack = 301`):

| `t` (ms) | Sentido | Segmento | Estado / interpretación |
| ---: | --- | --- | --- |
| `0` | C → S | `seq=101, len=1000` | Llega bien (101–1100) |
| `1` | C → S | `seq=1101, len=1000` | **✕ Perdido en tránsito** |
| `2` | C → S | `seq=2101, len=1000` | Llega fuera de orden (hueco en 1101) |
| `20` | S → C | `ACK=1101` | Confirma hasta 1100 |
| `22` | S → C | `ACK=1101` *(dup #1)* | Reitera el byte faltante `1101` |
| `23` | S → C | `ACK=1101` *(dup #2)* | Llegó otro segmento posterior (2101+) |
| `24` | S → C | `ACK=1101` *(dup #3)* | Dispara **retransmisión rápida** sin esperar *timeout* |
| `24` | C → S | `seq=1101, len=1000` | Retransmite el segmento perdido |
| `44` | S → C | `ACK=3101` | Acuse acumulado: ahora todo 101–3100 está recibido |

## 3. Control de flujo (`rwnd`) vs. control de congestión (`cwnd`)

El emisor siempre respeta **`en_vuelo ≤ min(cwnd, rwnd)`**.
Cronograma verificado en Python 3.12 (`MSS = 1000 B`, `RTT = 20 ms`, `rwnd = 6000 B`, `ssthresh = 8000 B`):

| RTT (`t`) | `cwnd` | `rwnd` | Máx. en vuelo | Factor limitante |
| --- | ---: | ---: | ---: | --- |
| `0 (0 ms)` | `1000 B` | `6000 B` | `1000 B` (1 MSS) | Congestión (`cwnd`) |
| `1 (20 ms)` | `2000 B` | `6000 B` | `2000 B` (2 MSS) | Congestión (`cwnd`) |
| `2 (40 ms)` | `4000 B` | `6000 B` | `4000 B` (4 MSS) | Congestión (`cwnd`) |
| `3 (60 ms)` | `8000 B` | `6000 B` | **`6000 B` (6 MSS)** | **Flujo (`rwnd` del receptor)** |
| *(Timeout)* | `1000 B` | `6000 B` | *`ssthresh = 3000 B`* | *Pérdida detectada* |
| `4 (80 ms)` | `1000 B` | `6000 B` | `1000 B` (1 MSS) | Congestión (Slow Start) |
| `5 (100 ms)` | `2000 B` | `6000 B` | `2000 B` (2 MSS) | Congestión |

## 4. Decisión razonada: ¿TCP o UDP?

| Caso | Elección | Justificación técnica |
| --- | --- | --- |
| Descarga de PDF / notas HTTP | **TCP** | Un solo byte perdido corrompe el archivo; requiere entrega ordenada y retransmisión. |
| Consulta DNS simple (50–100 B) | **UDP** *(con respaldo TCP)* | 1 solo paquete de ida y vuelta evita el costo del saludo TCP; si falla o excede tamaño, reintenta. |
| Llamada de voz en vivo | **UDP** *(RTP)* | Retransmitir audio de hace 400 ms empeora la conversación; conviene baja latencia y ocultar pérdidas breves. |
| Transferencia bancaria / API REST | **TCP** *(+ TLS)* | Exige integridad, orden y confirmación de entrega sobre sesión cifrada. |

## 5. Comprobación rápida con pauta

1. **Diferencia DNS vs. HTTP:** si `dig aula.ejemplo.cl` devuelve `198.51.100.20` y el navegador muestra *Conexión rechazada* en `:443`, ¿falla DNS o la pila TCP/servicio web? → **DNS funcionó**; falla alcance/firewall/escucha en TCP/443 (50 pts).
2. **Flujo vs. congestión:** con `cwnd = 8000 B` y `rwnd = 6000 B`, ¿cuántos bytes máximos puede mantener en vuelo el emisor y por qué? → **`6000 B`**, limitado por el receptor (`min(8000, 6000)`) (50 pts).
