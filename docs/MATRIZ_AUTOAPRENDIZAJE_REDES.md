# Matriz de auditoría de autoaprendizaje · Redes de computadoras

Evaluación completa de las **32 clases** (`M01–M08`), las **26 guías prácticas** (`19–44`) y las actividades de cierre (`45–51`). Cada fila comprueba el ciclo autónomo: **mecanismo explicado + predicción + evidencia + transferencia a otro caso**.

## A. Las 32 clases troncales (`M01–M08`)

| Ruta | Mecanismo explicado | Predicción antes del resultado | Evidencia | Ejercicio de transferencia | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `#redes-m01-l1` | PAN/LAN/WAN, roles switch/router/AP, OSI y TCP/IP | Puertos ocupados antes de conectar Est-C | `show vlan brief` | Calcular capacidad al sumar 6 PCs | Cumple (ampliada) |
| `#redes-m01-l2` | Cobre UTP/STP, T568A/B, fibra monomodo/multimodo (`medio-fibra-optica.png`) | Error esperado sin cable | Salida `ping` L2/L1 vs. UP | Elegir medio para 450 m exterior | Cumple (ampliada) |
| `#redes-m01-l3` | Pesos binarios, prefijo `/24` y `/26`, operación AND | Localidad de `.130/26` y conflicto duplicado | Figura `primera-lan.svg` + AND | Clasificar IP duplicada y `/26` | Cumple (ampliada) |
| `#redes-m01-l4` | Qué valida `ping` (L1–L3) + TCP vs. UDP | Por qué responde `ping` y falla web | Salida ICMP Reply | Justificar UDP en DHCP/DNS | Cumple (ampliada) |
| `#redes-m02-l1` | Encapsulación por capas, PDU y cambio de MAC en router | Qué encabezado cambia en R1 | `capas-encapsulacion.svg` | Explicar MAC destino = R2 | Cumple (ampliada) |
| `#redes-m02-l2` | Aprender por MAC origen, inundar y reenviar unicast | Puertos de salida con tabla vacía/parcial | Traza tabla MAC paso a paso | Predecir envío PC-2 → PC-3 | Cumple (ampliada) |
| `#redes-m02-l3` | ARP broadcast request / unicast reply + caché local | Por qué el 2.º ping omite ARP | `arp-y-ping.svg` + `arp -a` | Diagnosticar falta de ARP Reply | Cumple (ampliada) |
| `#redes-m02-l4` | ICMP Echo/Unreachable/Time Exceeded + TTL | TTL esperado tras 2 saltos | Salida `Reply ... TTL=64` | Diferenciar timeout de host apagado | Cumple (ampliada) |
| `#redes-m03-l1` | Relación `n + h = 32`, `2^h`, máscara por resta | Efecto de pasar `/27 → /26` | `bloques-ipv4.svg` | Derivar máscara y bloque de `/28` | Cumple (ampliada) |
| `#redes-m03-l2` | Red (host=0), broadcast (host=1), `/30` y borde `.128` | Clasificar `.127/26` vs. `.129/26` | Comprobación en bits | Justificar `/30` entre routers | Cumple (ampliada) |
| `#redes-m03-l3` | Capacidad mínima, RFC 1918/5737/APIPA y asimetría | Comunicación `/24` frente a `/25` | `misma-subred.svg` | Diagnosticar `169.254.*` | Cumple (ampliada) |
| `#redes-m03-l4` | VLSM mayor a menor, alineación y Plan A/B | Invalidez de `.32/26` | Tabla de rangos alineados | Ubicar sala de 30 hosts en reserva | Cumple (ampliada) |
| `#redes-m04-l1` | Decisión local/remota en el host y ARP al gateway | Qué tráfico sobrevive sin gateway | Comparación IP local vs. remota | Detectar gateway fuera de subred | Cumple (ampliada) |
| `#redes-m04-l2` | `administratively down`, `down/down`, `up/up` y `/30` | Cuándo aparece la ruta `C` | `show ip interface brief` | Detectar `.1/30` vs. `.5/30` | Cumple (ampliada) |
| `#redes-m04-l3` | Rutas `C`/`S`/`S*`, LPM y RIP vs. OSPF | Elección ante 2 saltos lentos vs. 3 fibra | `seleccion-ruta.svg` (tabla LPM) | Elegir salto para `198.51.100.7` | Cumple (ampliada) |
| `#redes-m04-l4` | Simetría ida/retorno y `TTL = 0` ante bucles | Si llega Echo Request sin retorno | `rutas-retorno.svg` + tabla salto | Escribir `ip route` de retorno en R2 | Cumple (ampliada) |
| `#redes-m05-l1` | Dominio broadcast L2 vs. subred L3 | Equipos que oyen ARP tras segmentar | Tabla antes/después V1 vs. V30/40 | Explicar fallo con misma IP y distinta VLAN | Cumple (ampliada) |
| `#redes-m05-l2` | Puerto de acceso sin etiqueta vs. VLAN 1 por defecto | Si el PC necesita saber su VLAN | `show vlan brief` | Corregir puerto olvidado en VLAN 1 | Cumple (ampliada) |
| `#redes-m05-l3` | Etiqueta 802.1Q en troncal y efecto de `allowed` | Tramo exacto con etiqueta 802.1Q | `vlan-y-troncal.svg` | Qué comando revisar con trunk `UP` | Cumple (ampliada) |
| `#redes-m05-l4` | Matriz de verificación: 2 positivas + 1 negativa | Por qué no basta un solo `ping` | Plantilla síntoma → cierre | Detectar regresión tras editar `allowed` | Cumple (ampliada) |
| `#redes-m06-l1` | Estática (infraestructura) vs. DHCP (clientes) y APIPA | Por qué el ámbito evita `.1–.99` | Plan `.5` estática + `.100–.120` | Diagnosticar `169.254.44.18` | Cumple (ampliada) |
| `#redes-m06-l2` | DORA sobre UDP 67/68 y parámetros extra | Por qué `REQUEST` va en broadcast | `dhcp-dora.svg` + concesión | Resolver GW `.250` entregado por DHCP | Cumple (ampliada) |
| `#redes-m06-l3` | Registros `A`/`AAAA`/`CNAME`/`MX`, TTL y `NXDOMAIN` | Capas ya probadas si `ping` IP OK | Salida `dig` con TTL 86400 | Planificar baja de TTL antes de migrar | Cumple (ampliada) |
| `#redes-m06-l4` | Orden `ipconfig → ping GW/IP → dig/TCP 443` | Si revisar DNS cuando falla GW | Árbol de decisión 3 pasos | Elegir primera prueba discriminante | Cumple (ampliada) |
| `#redes-m07-l1` | Reglas RFC 5952, ceros a la izquierda y un solo `::` | Por qué `::1::5` es inválida | Expansión a 8 hextetos | Expandir `fe80::10` y validar equivalencia | Cumple (ampliada) |
| `#redes-m07-l2` | Prefijo `/64`, `fe80::/10` no enrutable y `%interfaz` | Cuál destino exige `%eth0` | Tabla `eth0` vs. `eth1` | Explicar alcance de `fe80::10` | Cumple (ampliada) |
| `#redes-m07-l3` | NDP (NS multicast / NA unicast) y DAD | Eventos previos al 1.º ICMPv6 | `ndp-ipv6.svg` | Qué evita DAD ante IPv6 duplicada | Cumple (ampliada) |
| `#redes-m07-l4` | Doble pila independiente (solo v4 vs. solo v6) | Si `ping` IPv4 valida IPv6 | Tabla Red A vs. Red B | Descartar cable cuando IPv6 sí pasa | Cumple (ampliada) |
| `#redes-m08-l1` | Inventario verificado vs. plano antiguo | En cuál fuente confiar | Cita de discrepancia real | Listar 4 salidas mínimas de inventario | Cumple (ampliada) |
| `#redes-m08-l2` | Hipótesis falsables + ACL (1.ª coincidencia/wildcard) | Flujo SSH ante ACL solo HTTPS | `orden-acl.svg` (tabla flujos) | Evaluar wildcard `/24` y `in`/`out` | Cumple (ampliada) |
| `#redes-m08-l3` | Reparación ascendente + VPN (GRE vs. IPsec) | Riesgo de GRE puro en Internet | `vpn-comparacion.svg` | Justificar 1 cambio a la vez | Cumple (ampliada) |
| `#redes-m08-l4` | Regresión + marco chileno (21.663/719/459) | Límites antes de capturar logs | Fuentes oficiales BCN + plantilla | Distinguir prueba de humo vs. regresión | Cumple (ampliada) |

## B. Guías prácticas (`19–44`) y evaluaciones (`45–51`)

- **26 guías (`#redes-guia-19`..`#redes-guia-44`):** todas enlazadas desde la clase que introduce su concepto (`relatedGuides`) y con enlace de vuelta (`lessonRef`). Distractores revisados con feedback que explica qué dato invalida cada opción.
- **#45 Casos de mesa e intercalados (`#redes-casos-mesa`):** 3 escenarios completos sin simulador con registros `show vlan brief`, `show ip route` y `dig`, predicción y solución desplegable.
- **#46 Ayuda graduada (`#redes-ayuda-graduada`):** progresión *completo → incompleto (pista + solución desplegable) → autónomo (solución desplegable separada)*.
- **#47 Banco de errores frecuentes (`#redes-errores`):** 6 fallos clásicos con síntoma, prueba discriminante e indicio engañoso.
- **#48 Repasos intercalados:** presentes en las **32 clases** (`interleavedReview`) y en `#redes-casos-mesa`.
- **#50 Casos integradores M01–M08 (`#redes-integradores`):** 8 casos completos con topología/inventario, evidencia, consigna, rúbrica, solución razonada oculta tras `<details>` y alternativas válidas.
- **#51 Certamen final de diagnóstico (`#redes-certamen-diagnostico`):** variantes A (Oficina Norte) y B (Oficina Sur) con plano, inventario **sin pistas de la respuesta**, salidas reales (`ipconfig`, `show interfaces trunk`, `show ip route`, `dig`, `ping`), rúbrica y pauta desplegable.
