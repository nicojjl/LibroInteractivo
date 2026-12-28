# Decisiones por figura · Redes de computadoras

Auditoría basada en las capturas de `D:/----/auditoria-redes-34b6dbf/` (390 px, tema Papel y contraste oscuro).

| Figura / aparición | Decisión | Motivo |
| :--- | :--- | :--- |
| 32 esquemas genéricos de 3 cajas (`.redes-schema`) | **Sustituidos por lista vertical HTML** | Repetían texto de la clase y recortaban etiquetas largas a 390 px (`m03-l4`, `m04-l3`, `m07-l1`, `m07-l2`, `m08-l4`). |
| `primera-lan.svg` en `m01-l3` | **Conservada** | Coincide con `.40.10/24` y `.40.20/24` y responde si pertenecen a la misma subred. |
| `primera-lan.svg` en **Guía 22** | **Sustituida por `misma-subred.svg`** | La captura anterior mostraba `.40.10/24` y `.40.20/24` mientras la pregunta trataba `.10.10/24` frente a `.10.150/25`. |
| `arp-y-ping.svg` en `m02-l3` | **Conservada** | Las 3 viñetas distinguen difusión ARP, respuesta unicast e intercambio ICMP. |
| `vlan-y-troncal.svg` en `m05-l3` y Guía 32 | **Conservada** | Muestra `allowed=10,20` vs. `allowed=10` y dónde viaja la etiqueta 802.1Q. |
| `rutas-retorno.svg` en Guía 28 | **Conservada** | Responde dónde se descarta el retorno en `R2`. |
| `dhcp-dora.svg` en Guía 33 | **Conservada** | Secuencia DORA con parámetros entregados. |
| `ndp-ipv6.svg` en Guía 40 | **Conservada** | Distingue DAD, NS multicast y NA unicast frente a ARP. |
| `medio-fibra-optica.png` en `m01-l2` | **Conservada** | Muestra núcleo, cubierta, búfer, refuerzo y protección exterior con atribución. |
| `capas-encapsulacion.svg` en `m02-l1` | **Redibujada** | Antes era 4 cajas planas; ahora muestra encabezados reales y el cambio de MAC + `TTL 64→63` al cruzar R1. |
| `bloques-ipv4.svg` en `m03-l1` | **Redibujada** | Antes era 4 cajas planas; ahora muestra rangos alineados `/24`, `/25`, `/26` (resaltando `.70`) y `/27`. |
| `seleccion-ruta.svg` en `m04-l3` | **Redibujada** | Antes era 3 cajas planas; ahora muestra barras de coincidencia LPM para `10.20.3.9`. |
| `orden-acl.svg` en `m08-l2` | **Redibujada** | Antes era 3 cajas planas; ahora presenta la regla extendida, wildcard `/24` y 3 flujos evaluados. |
| `vpn-sedes.svg` en `m08-l3` | **Retirada (consolidada)** | Duplicaba `vpn-comparacion.svg`; `m08-l3` reutiliza ahora `vpn-comparacion.svg` directamente. |
| `vpn-comparacion.svg` en Guía 36 y `m08-l3` | **Conservada** | Compara extremos sitio a sitio vs. acceso remoto y diferencia GRE de IPsec. |
