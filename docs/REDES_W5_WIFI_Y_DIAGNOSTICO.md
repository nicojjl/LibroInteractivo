# Redes · W5: Wi‑Fi (cobertura, capacidad, plano) y protocolo de diagnóstico

- **SHA de partida:** `3128775` (tras W4)
- **Figura original:** [wifi-plano.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/wifi-plano.svg) *(reutilizable sin WASM; diferencia atenuación por muro de hormigón, canales `36`/`149` y zona sombra `-82 dBm`)*

## 1. Dos distinciones clave antes de diagnosticar

- **Cobertura vs. capacidad:** *cobertura* es la intensidad de señal (`RSSI`, ej. `-55 dBm` buena vs. `-82 dBm` débil). *Capacidad* es el tiempo de aire compartido (*airtime*): 45 dispositivos activos en un solo AP a `-50 dBm` tienen excelente señal y aun así navegación lenta por contención.
- **Enlace Wi‑Fi vs. acceso a Internet:** estar *Conectado al SSID* solo confirma asociación de capa 2 (y clave/autenticación); **no** garantiza concesión DHCP, puerta de enlace, DNS ni salida al ISP.

## 2. Protocolo de pruebas de menor a mayor alcance

1. **Capa física / radio:** SSID visible, banda (`2.4`/`5 GHz`), `RSSI`, ruido/interferencia (canales `1/6/11` sin solape en `2.4 GHz`).
2. **Asociación inalámbrica:** autenticación completada y sin desconexiones repetidas.
3. **Configuración IP local (DHCP):** dirección válida (`10.x.x.x`, **no** APIPA `169.254.x.x`), máscara y *gateway*.
4. **Alcance local:** `ping` al *gateway* (`RTT` estable, `0 %` pérdida).
5. **Alcance IP remoto:** `ping 198.51.100.1` *(red de ejemplo)*.
6. **Resolución DNS:** consulta de nombre (`aula.ejemplo.cl`).
7. **Servicio de aplicación:** `HTTPS :443` / código de respuesta HTTP.

## 3. Tres incidentes sintéticos con mediciones

| Incidente | Síntoma reportado | Mediciones observadas | Causa más probable y primera acción |
| --- | --- | --- | --- |
| **I1 · Auditorio saturado** | «La señal está llena pero los videos se cortan» | `RSSI = -52 dBm`, `2.4 GHz Ch 6`, `48` clientes en 1 AP, pérdida al *gateway* `18 %`, `RTT` oscila `4–190 ms` | **Capacidad / interferencia** (no cobertura). Mover clientes a `5 GHz` y repartir carga con segundo AP en canal no solapado (`Ch 36` / `Ch 149`). |
| **I2 · Oficina en zona sombra** | «En la oficina del fondo se cae el Wi‑Fi» | `RSSI = -82 dBm` tras muro de hormigón (`-12 dB`), tasa negociada `6 Mbps`, en `Sala B` funciona bien (`-58 dBm`) | **Cobertura insuficiente**. Reubicar/añadir AP cableado en la oficina; no subir potencia al máximo (el cliente sigue transmitiendo débil). |
| **I3 · Conectado sin Internet** | «Dice conectado pero no abre ningún sitio» | `RSSI = -56 dBm`, IP `10.10.20.44/24`, *gateway* responde `2 ms (0 % pérdida)`, `ping 198.51.100.1` OK (`18 ms`), consulta DNS `timeout` | **Fallo exclusivo de DNS** (enlace Wi‑Fi, DHCP, *gateway* y salida IP funcionan). Verificar servidor DNS asignado por DHCP y regla que permita `UDP/TCP 53`. |

## 4. Rúbrica para evaluar la explicación del alumno (100 pts)

| Criterio | Pts | Excelente | Insuficiente |
| --- | ---: | --- | --- |
| Orden de pruebas (menor a mayor alcance) | 25 | Avanza de radio → DHCP → *gateway* → IP remota → DNS → HTTP | Reinicia router o cambia DNS sin verificar señal ni IP |
| Uso de evidencia numérica | 30 | Cita `RSSI`, pérdida/RTT o dirección IP exacta para descartar hipótesis | Afirma «es el Wi‑Fi» sin citar mediciones |
| Distinción cobertura/capacidad y Wi‑Fi/Internet | 25 | Separa claramente señal fuerte de saturación y asociación de DNS | Confunde «barras llenas» con buen ancho de banda o salida a Internet |
| Acción correctiva mínima y comprobación posterior | 20 | Propone un solo cambio coherente y cómo verificar que se resolvió | Propone cambiar todo a la vez sin prueba de verificación |
