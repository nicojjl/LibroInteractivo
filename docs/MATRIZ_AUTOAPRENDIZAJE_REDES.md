# Matriz de auditoría de autoaprendizaje · Redes de computadoras

Evaluación del bloque de guías prácticas (`19–44`), casos de mesa (`45`), ayuda graduada (`46`), banco de errores (`47`), repasos intercalados (`48`), casos integradores (`50`) y certamen final de diagnóstico (`51`) para confirmar que cada tema permite aprender de forma autónoma: **mecanismo + predicción + evidencia + transferencia a otro caso**.

| Tema / Guía | Habilidad que enseña | Mecanismo | Predicción / evidencia | Actividad que demuestra dominio |
| :--- | :--- | :--- | :--- | :--- |
| 19 · Binario con el tamaño justo | Convertir octetos y aplicar máscara AND | Tabla de pesos + 2 conversiones + AND | Cálculo en bits de `.70 AND .192` | Quiz: `100 AND 224 = 96` |
| 20 · Máscara y prefijo | Derivar `/24`, `/26`, `/27` y explicar división por 2 | Relación `red + host = 32` | Tabla comparativa de `2^h` | Quiz: hosts útiles en `/27` |
| 21 · Red, broadcast y hosts | Calcular rangos y reconocer bordes | Bloque + comprobación en bits | Borde `.128/26` | Quiz: validez de `.128/26` como host |
| 22 · ¿Misma subred? | Comparar prefijos propios en ambos extremos | Figura `primera-lan.svg` + tabla asimétrica | Caso `/24` frente a `/25` | Quiz: por qué falla la comunicación asimétrica |
| 23 · VLSM por capacidad | Ordenar grupos, alinear múltiplos y validar planes | Tabla de 3 grupos + Plan B alternativo | Comprobación de solapamientos | Quiz: error de alinear `/26` en `.32` |
| 24 · Públicas, privadas y especiales | Clasificar alcances bajo CIDR sin clases A/B/C | Tabla RFC 1918 / loopback / link-local / 5737 | Escenario APIPA `169.254.44.18` | Quiz: diagnóstico de dirección link-local |
| 25 · Puerta de enlace desde el host | Decidir ARP al destino vs. ARP al gateway | Regla de comparación con prefijo local | Gateway erróneo `.99` | Quiz: qué conexiones siguen funcionando |
| 26 · Leer una tabla de rutas | Interpretar `C`, `S`, `S*`, salto e interfaz | Tabla R1 con 4 rutas | Trazado de 3 destinos | Quiz: significado del código `C` |
| 27 · Prefijo más largo (LPM) | Elegir ruta más específica tras instalación | Tabla con `/0`, `/16`, `/24`, `/25` | Destinos `.200` vs `.10` | Quiz: destino sin coincidencia específica |
| 28 · Rutas estáticas y retorno | Diagnosticar falta de ruta de retorno | Figura `rutas-retorno.svg` | Ida OK / descarte en R2 | Quiz: punto exacto de descarte |
| 29 · Enrutamiento dinámico | Comparar saltos (RIP) vs. costo (OSPF) | Tabla conceptual + convergencia | Caída de enlace principal | Quiz: definición de convergencia |
| 30 · Rastreo entre redes | Separar L2 (MAC por tramo) de L3 (IP) y TTL | Tabla por salto `PC-A → R1 → R2 → PC-B` | Comportamiento TTL=0 | Quiz: qué modifica R1 al reenviar |
| 31 · Qué separa una VLAN | Distinguir dominio broadcast de subred IP | Tabla antes/después (VLAN 1 vs. 10/20) | Alcance de ARP Request | Quiz: quién recibe broadcast en VLAN 10 |
| 32 · Acceso y troncales | Ubicar etiqueta 802.1Q y efecto de `allowed` | Figura `vlan-y-troncal.svg` | Tramo exacto con etiqueta | Quiz: qué equipo lee etiqueta 802.1Q |
| 33 · Secuencia DHCP DORA | Explicar parámetros entregados además de IP | Figura `dhcp-dora.svg` | Concesión válida con GW erróneo | Quiz: parámetros que entrega DHCP |
| 34 · DNS con dos fallos | Distinguir `NXDOMAIN` de registro A antiguo | Tabla contrastada + salida `dig` | Ping por IP OK vs. nombre erróneo | Quiz: diagnóstico ante IP antigua en `dig` |
| 35 · ACL defensiva | Evaluar primera coincidencia, wildcard y `in`/`out` | Tabla de conceptos + ACL HTTPS + flujos | Matriz de 3 flujos | Quiz: wildcard de `/24` |
| 36 · VPN sitio a sitio y remoto | Separar encapsulación (GRE) de cifrado (IPsec) | Figura `vpn-comparacion.svg` | Comparación de extremos | Quiz: propiedad ausente en GRE puro |
| 37 · Marco chileno (21.663/719/459) | Delimitar autorización, minimización y reporte | Tabla oficial BCN + caso ficticio | Límite de acceso a logs | Quiz: acción correcta ante permiso insuficiente |
| 38 · Comprimir y expandir IPv6 | Quitar ceros a la izquierda y usar `::` una vez | Pasos + caso inválido con doble `::` | Equivalencia por expansión | Quiz: identificar representación inválida |
| 39 · `/64` y alcance link-local | Interpretar `fe80::` con identificador de interfaz | Tabla de 2 interfaces (`eth0`, `eth1`) | Selección de enlace | Quiz: por qué se exige `%interfaz` |
| 40 · Descubrimiento de vecinos NDP | Diferenciar NS/NA multicast y DAD de ARP | Figura `ndp-ipv6.svg` | Eventos previos a ping IPv6 | Quiz: papel de DAD antes de asignar IP |
| 41 · Diagnóstico doble pila | Evaluar IPv4 e IPv6 de forma independiente | Dos escenarios opuestos (solo v4 / solo v6) | Tabla de pruebas por pila | Quiz: validez de prueba positiva en una sola pila |
| 42 · Rutina por capas | Elegir primera prueba que discrimine causas | Síntoma «no abre el portal» + árbol | Bifurcación según resultado | Quiz: prueba que separa L3 de DNS |
| 43 · Salidas anotadas | Extraer el campo exacto que respalda la hipótesis | `ipconfig`, MAC, rutas y `dig` anotados | Evidencia textual obligatoria | Quiz: citar línea que prueba ruta faltante |
| 44 · Confirmar reparación | Registrar síntoma → causa → cambio → regresión | Caso troncal VLAN 20 restaurada | Prueba positiva + aislamiento | Quiz: verificación completa de troncal |

## Cobertura práctica y evaluativa (`45–52`)

- **#45 Casos de mesa (`#redes-casos-mesa`):** 3 escenarios completos sin simulador con topología, configuración, registros y solución razonada.
- **#46 Ayuda graduada (`#redes-ayuda-graduada`):** progresión *completo → incompleto con pistas → autónomo* en subredes, rutas y VLAN.
- **#47 Banco de errores frecuentes (`#redes-errores`):** 6 errores clásicos con síntoma, prueba discriminante e indicio engañoso.
- **#48 Repasos intercalados:** integrados en `#redes-casos-mesa` y `#redes-certamen-diagnostico` (distinguiendo VLAN vs. prefijo IP, retorno vs. gateway, DNS vs. ACL).
- **#49 Distractores plausibles:** revisados en las guías `38–44` con retroalimentación que invalida cada opción con el dato concreto.
- **#50 Casos integradores M01–M08 (`#redes-integradores`):** 8 casos nuevos con requisitos, rúbrica por criterio, solución y alternativas aceptadas.
- **#51 Certamen final de diagnóstico (`#redes-certamen-diagnostico`):** 2 variantes equivalentes (A y B) con plano, inventario, salidas y 4 fallos independientes (direccionamiento, VLAN, enrutamiento, DNS).
