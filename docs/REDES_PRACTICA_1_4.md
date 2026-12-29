# Redes en la práctica · Fichas 1–4 (Casa y comercio)

Fuentes de contraste recomendadas:
- [Cisco Business CBS110 y PoE](https://team-development.cisco.com/c/en/us/support/smb/product-support/small-business/CBS110/CBS110-Resource-Center-Expanding-Networking.html)
- [Cisco WAP 100 Series (AP, gateway y Wi-Fi de invitados)](https://www.cisco.com/c/en/us/products/collateral/wireless/small-business-100-series-wireless-access-points/datasheet-c78-736450.pdf)

| Caso | Recurso SVG | Cálculo clave verificado (Python 3.12) | Datos completos |
| --- | --- | --- | --- |
| 1. Cámaras PoE de una casa | [caso-01.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/casos/caso-01.svg) | `4 × 12 W = 48 W` (`64 W` pres., margen `16 W`); `4 TB = 23.1 días` (`Alt 6 cams/PTZ = 85 W, 10.3 días`) | [practica-casos-1-4.json](file:///d:/----/opt-auditoria-0f1b6c6/redes/data/practica-casos-1-4.json) |
| 2. Alarma en un negocio | [caso-02.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/casos/caso-02.svg) | `12 V × 7 Ah × 0.8 = 67.2 Wh` → `3.73 h` a `18 W` (`Alt +6 W = 2.80 h`) | idem |
| 3. Wi-Fi de invitados en un café | [caso-03.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/casos/caso-03.svg) | VLAN 10 Personal/Caja vs. VLAN 20 Invitados aislada con ACL `first-match` | idem |
| 4. Impresión en una oficina | [caso-04.svg](file:///d:/----/opt-auditoria-0f1b6c6/redes/figuras/casos/caso-04.svg) | Reserva DHCP MAC → `.50`; contraste apagada / IP cambiada / cola detenida | idem |
