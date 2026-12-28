# Auditoría pedagógica de las 32 clases · Redes de computadoras

Auditoría realizada sobre `b8f7cff` (descendiente verificado de `34b6dbf`) antes de ampliar las clases troncales y conectar las guías `19–44`.

## Diagnóstico general

- **Extensión previa:** 23 de 32 clases tenían solo 112–160 palabras totales (17–27 palabras de explicación real); las otras 9 llegaban a 261–294 palabras gracias a `studyNotes` breves.
- **Vacío principal:** faltaba el puente razonado entre definición y ejercicio (derivación binaria, tabla de bloques, decisión local/remota, encapsulación con salto de router, contraste TCP/UDP, aprendizaje progresivo del switch, DORA, DAD y diagnóstico paso a paso).
- **Escenarios recurrentes adoptados:** (1) **Sala de clases** (`192.168.40.0/24` / `192.168.10.0/26`), (2) **Dos departamentos** (VLAN 10/20 o 30/40 entre dos switches) y (3) **Dos sedes** (`R1 ↔ R2` sobre tránsito `10.10.10.0/30` o `10.255.0.0/30`).

## Tabla de las 32 clases

| Clase | Concepto que aparecía antes de explicarse | Ejemplo resuelto que faltaba | Actividad que mide comprensión | Escenario |
| :--- | :--- | :--- | :--- | :--- |
| M01 · C1 | Modelo OSI/TCP-IP y alcance PAN/LAN/WAN | Clasificación de dispositivos reales + capacidad de puertos | Predecir puertos libres y rol de cada equipo | Sala de clases |
| M01 · C2 | Diferencia entre señal física, categoría de cable y estado L2/L3 | Comparar cable directo T568A/B, cobre vs. fibra monomodo/multimodo | Descartar L1 antes de tocar IP | Sala de clases |
| M01 · C3 | Derivación de `/24`, `/26` y máscara con bits | `192.168.40.10/24` y `192.168.10.70/26` resueltos en bits con AND | Determinar si dos IPs comparten bloque | Sala de clases |
| M01 · C4 | Qué capas valida un ping y diferencia TCP/UDP | Recorrido completo de un `ping` exitoso frente a uno fallido | Separar alcance L1/L2/L3 de capa de transporte | Sala de clases |
| M02 · C1 | Encapsulación por capas y cambio de encabezados | Comparar trama Ethernet + paquete IP + segmento TCP en 2 tramos | Predecir qué encabezado cambia en el router | Sala de clases / Sedes |
| M02 · C2 | Inundación inicial (flooding) vs. reenvío unicast | Traza de tabla MAC vacía → 1.ª trama → 2.ª trama → 3.ª trama | Predecir puertos de salida ante MAC conocida/desconocida | Sala de clases |
| M02 · C3 | Por qué ARP es broadcast en la solicitud y unicast en la respuesta | Ping con caché vacía vs. segundo ping con caché poblada | Explicar ausencia de ARP en el segundo ping | Sala de clases |
| M02 · C4 | Diferencia ICMP vs. TCP/UDP y campo TTL | Contraste entre `Echo Reply`, `Request timed out` y `Time Exceeded` | Distinguir fallo de retorno de bloqueo TCP | Sala de clases / Sedes |
| M03 · C1 | Por qué sumar 1 bit al prefijo divide el bloque entre 2 | Derivar `/24`, `/25`, `/26`, `/27` desde `red + host = 32` | Calcular máscara decimal y bloque sin memorizar | Dos departamentos |
| M03 · C2 | Significado binario de todos los bits de host en `0` o `1` | `172.20.4.70/26` y caso de borde `.64` / `.127` / `.128` | Clasificar si una IP es red, host o broadcast | Dos departamentos |
| M03 · C3 | Máscaras distintas en ambos extremos y RFC 1918/5737 | `.62/26` vs. `.65/26` y caso asimétrico `/24` vs. `/25` | Justificar decisión local/remota por extremo | Dos departamentos |
| M03 · C4 | Alineación a múltiplos exactos y por qué no usar `.32/26` | Plan A y Plan B VLSM para 60/25/12 hosts en un `/24` | Validar solapamientos y proponer reserva libre | Dos sedes |
| M04 · C1 | Decisión ARP al destino vs. ARP al gateway | Host `.10/24` con gateway erróneo `.99` hacia LAN y remoto | Predecir qué tráfico sigue funcionando | Dos sedes |
| M04 · C2 | Diferencia entre interfaz `administratively down` y `up/down` | Salida `show ip interface brief` con 3 estados distintos | Identificar si el problema es config, cable o IP | Dos sedes |
| M04 · C3 | Búsqueda LPM frente a instalación y rutas dinámicas | Tabla con `/0`, `/16`, `/24`, `/25` + RIP vs. OSPF | Seleccionar siguiente salto para 3 destinos | Dos sedes |
| M04 · C4 | Por qué una ruta estática de ida no garantiza el retorno | Traza salto a salto con IP/MAC/TTL y descarte en `R2` | Corregir la tabla de `R2` citando la evidencia | Dos sedes |
| M05 · C1 | Dominio de broadcast L2 frente a subred L3 | Conteo de equipos que oyen un ARP antes y después de segmentar | Predecir alcance de difusión en 2 departamentos | Dos departamentos |
| M05 · C2 | Qué ocurre cuando dos puertos están en distinta VLAN de acceso | Caso `Rec-A (V30)` vs. `Rec-B (V1)` con la misma subred IP | Diagnosticar pertenencia errónea con `show vlan brief` | Dos departamentos |
| M05 · C3 | Dónde se añade/quita la etiqueta 802.1Q | Recorrido completo `PC-B1 → SW-1 → SW-2 → PC-B2` con `allowed=10` | Predecir qué VLAN cruza y cuál se corta | Dos departamentos |
| M05 · C4 | Regresión de aislamiento al reparar un troncal | Matriz de 3 pruebas obligatorias (V30↔V30, V40↔V40, V30↔V40) | Justificar por qué un único ping no cierra el caso | Dos departamentos |
| M06 · C1 | Ámbito DHCP, exclusiones y APIPA `169.254.0.0/16` | Comparar servidor `.5` estático frente a clientes `.100–.120` | Decidir qué equipos deben llevar IP fija | Sala de clases |
| M06 · C2 | Secuencia DORA y parámetros adicionales a la IP | Concesión válida con gateway `.250` (real `.1`) | Diagnosticar fallo remoto con IP DHCP válida | Sala de clases |
| M06 · C3 | Registros `A`, `TTL` y diferencia `NXDOMAIN` vs. IP antigua | Salida `dig` antes y después de migrar un servidor | Elegir acción correcta según código/TTL | Sala de clases / Sedes |
| M06 · C4 | Orden lógico de pruebas para no confundir DHCP, L3 y DNS | Árbol de decisión con 3 síntomas distintos | Elegir la primera prueba que separa hipótesis | Sala de clases / Sedes |
| M07 · C1 | Reglas RFC 5952 y por qué doble `::` es ambiguo | Expansión de dos formas equivalentes + detección de inválida | Expandir a 8 hextetos para probar equivalencia | Sala de clases |
| M07 · C2 | Alcance no enrutable de `fe80::/10` y zona `%interfaz` | Equipo con `eth0` y `eth1` compartiendo `fe80::/64` | Explicar cuándo es obligatorio `%interfaz` | Dos departamentos |
| M07 · C3 | Multicast *solicited-node* y verificación previa DAD | Secuencia DAD → NS multicast → NA unicast → ICMPv6 | Contrastar NDP con ARP en una LAN | Sala de clases |
| M07 · C4 | Independencia total entre pilas IPv4 e IPv6 | Dos redes opuestas (solo v4 OK vs. solo v6 OK) | Registrar evidencia separada por pila | Dos sedes |
| M08 · C1 | Contrastar plano antiguo contra salidas reales | Detectar 2 discrepancias entre documento y `show vlan`/`ipconfig` | Citar línea exacta que contradice el plano | Dos sedes |
| M08 · C2 | Separar síntoma de hipótesis + ACL defensiva (primera coincidencia) | Evaluar 3 flujos sobre ACL HTTPS (`permit` + `deny` implícito) | Predecir qué flujo se permite/deniega y por qué | Dos sedes |
| M08 · C3 | Orden de reparación + VPN (GRE vs. IPsec) | Reparar L1/VLAN antes de rutas/DNS; comparar túnel cifrado vs. plano | Justificar por qué GRE puro no da confidencialidad | Dos sedes |
| M08 · C4 | Pruebas de regresión y marco chileno (21.663, 21.719, 21.459) | Informe completo: síntoma → causa → cambio → pruebas + límites legales | Validar cierre sin regresiones ni exceso de permiso | Dos sedes |
