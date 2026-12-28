# Auditoría de profundidad y distractores · Redes de computadoras

Revisión realizada sobre `a88b093` cubriendo OSI/TCP-IP, máscara y VLSM, ida y retorno, VLAN, doble pila y las **26 guías prácticas (19–44)**.

## 1. Huecos encontrados y cierre verificable por ruta prioritaria

| Ruta | Hueco detectado en `a88b093` | Cambio aplicado / cierre | Ejercicio que comprueba el dominio |
| :--- | :--- | :--- | :--- |
| `#redes-m01-l1` | OSI/TCP-IP introducido sin ejemplo numérico de capas ni capacidad | Mantiene explicación de 4 vs. 7 capas + caso sala (19/24 puertos) | Predecir puertos al sumar 6 PCs + quiz cierre |
| `#redes-m02-l1` | Encapsulación densa en SVG a 390 px | Diagrama limpio `L2 MAC → IP TTL 64/63 → TCP+HTTP` + ficha HTML de direcciones/puertos | Explicar cambio de MAC en R1 vs. IP intacta |
| `#redes-m03-l1` | SVG `/24..27` con etiquetas apretadas a 390 px | Diagrama `420px` legible + tabla HTML de bloques/máscaras | Derivar máscara y bloque de `/28` sin tabla |
| `#redes-m03-l4` | VLSM sin comprobar sesgo en guía 23 | Guía 23 reequilibrada + caso integrador `#redes-integrador-m03` | Plan A y Plan B sin solapamientos ni `.32/26` |
| `#redes-m04-l4` | Retorno en certamen A sin `R-Borde` ni enlace `/30` en plano | Plano y tablas de `R1` y `R-Borde` unificados (`172.16.0.0/30`) | Deducir `ip route 10.10.20.0 255.255.255.0 172.16.0.1` |
| `#redes-m05-l3` | Enlaces «Caso integrador» abrían el listado general | Deep-link directo a `#redes-integrador-m05` | 3 pruebas de cierre (2 positivas + 1 aislamiento) |
| `#redes-m06-l2` | `dhcp-dora.svg` con texto pequeño a 390 px | Secuencia visual grande (`D-O-R-A`) + ficha HTML con puertos UDP 67/68 y GW/DNS | Diagnosticar GW `.250` con IP DHCP válida |
| `#redes-m07-l3` | `ndp-ipv6.svg` con multicast/DAD apretado a 390 px | Diagrama limpio `DAD → NS → NA` + ficha HTML con `ff02::1:ffXX:XXXX` y `::` | Diferenciar NDP multicast de ARP broadcast |
| `#redes-m07-l4` | Validar independencia de doble pila | Contraste Red A (solo v4) vs. Red B (solo v6) + Guía 41 | Justificar por qué `ping` IPv4 no cierra IPv6 |
| `#redes-m08-l2` | `orden-acl.svg` ilegible a 390 px | Flujo visual 2 pasos (`Regla 10 → Implícita`) + tabla HTML de 3 flujos | Evaluar SSH (TCP/22) y wildcard `/24` |

## 2. Revisión de distractores y orden visible en las 26 guías (`19–44`)

- **Antes (`a88b093`):** **19 / 26 (73.1%)** guías tenían la respuesta correcta como la opción **única más larga**.
- **Después:** **Keys `{ a: 8, b: 11, c: 7 }`** · **`uniqueLongest = 9/26 (34.6%)`** · **`uniqueShortest = 7/26 (26.9%)`** · **`intermedia = 10/26 (38.5%)`**.
- Ninguna opción usa relleno; cada distractor representa un error real del tema y su `fb` explica qué dato lo invalida.
