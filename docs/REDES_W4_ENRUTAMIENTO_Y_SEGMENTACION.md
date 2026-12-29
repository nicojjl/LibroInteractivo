# Redes · W4: Enrutamiento (Estáticas, OSPF, BGP) y segmentación defensiva (NAT/ACL)

- **SHA de partida:** `3128775` (`main`)
- **Bases reutilizadas:** `redes/figuras/seleccion-ruta.svg`, `rutas-retorno.svg`, `orden-acl.svg` (todo sobre redes propias ficticias RFC 1918 y documentación RFC 5737 `198.51.100.0/24`, `203.0.113.0/24`)

## 1. De rutas estáticas a OSPF y BGP (progresión conceptual)

| Mecanismo | Alcance | Cómo elige el camino | Cuándo conviene |
| --- | --- | --- | --- |
| **Estática (`S`)** | Enlace o campus pequeño | Configurada manualmente | Topologías simples, salida por defecto (`0.0.0.0/0`), enlaces de respaldo |
| **OSPF (`O`)** | Interno (IGP, dentro de un campus/AS) | Estado de enlace: calcula el menor **costo** acumulado (ej. inverso del ancho de banda) | Varias sedes con enlaces redundantes donde mantener rutas estáticas es propenso a errores |
| **BGP (`B`)** | Entre dominios (EGP, entre sistemas autónomos) | Vector de caminos (`AS_PATH`) y **políticas** entre organizaciones/ISPs | Interconectar el AS propio con uno o más proveedores |

## 2. Selección por prefijo más específico (LPM) verificada en Python 3.12

Tabla de `R-SedeA` (en orden de evaluación real por longitud de prefijo, **no** por orden de lectura):

| Prefijo | Siguiente salto | Interfaz | Origen |
| --- | --- | --- | --- |
| `10.10.10.0/24` | directa | `Gi0/0.10` | `C` (Docentes) |
| `10.10.20.0/24` | directa | `Gi0/0.20` | `C` (Invitados) |
| `10.10.50.0/24` | directa | `Gi0/0.50` | `C` (DMZ Portal) |
| `10.20.0.0/16` | `172.16.0.2` | `Gi0/1` | `O` (OSPF, costo 20) |
| `10.20.128.0/25` | `172.16.0.6` | `Gi0/2` | `S` (Estática específica) |
| `198.51.100.0/24` | `203.0.113.1` | `Gi0/3` | `B` (BGP, `AS65002`) |
| `0.0.0.0/0` | `203.0.113.1` | `Gi0/3` | `S*` (Por defecto) |

Resultados comprobados (`ipaddress` en Python 3.12):
- `10.10.10.42` → **`10.10.10.0/24`** (`Gi0/0.10`, conectada).
- `10.20.128.5` → **`10.20.128.0/25`** (`Gi0/2`, gana `/25` sobre `/16` aunque OSPF conozca `10.20.0.0/16`).
- `10.20.5.9` → **`10.20.0.0/16`** (`Gi0/1`, OSPF).
- `198.51.100.20` → **`198.51.100.0/24`** (`Gi0/3`, BGP `AS65002`).
- `203.0.113.99` → **`0.0.0.0/0`** (`Gi0/3`, ruta por defecto).
- *Ruta de retorno:* si `Sede B` conoce `10.10.10.0/24` por `Gi0/1` pero carece de retorno hacia `10.10.20.0/24`, el tráfico sale de `Sede A` y **muere silenciosamente al volver**.

## 3. NAT (PAT) de salida en red ficticia

| Origen interno (RFC 1918) | Traducción pública (RFC 5737) | Destino |
| --- | --- | --- |
| `10.10.10.20:51234` | `203.0.113.10:40001` | `198.51.100.20:443` |
| `10.10.20.15:51234` | `203.0.113.10:40002` | `198.51.100.20:443` |

*(Los puertos externos distintos permiten multiplexar ambas sesiones tras una sola IP pública; el firewall sigue evaluando las políticas de tráfico antes/después del NAT según la dirección del flujo.)*

## 4. Matriz ACL / Firewall defensiva (primera coincidencia gana)

Reglas: `R1` Permitir Docentes → Portal `10.10.50.10:443`; `R2` Permitir Invitados → Portal `10.10.50.10:443`; `R3` Denegar Invitados → `10.10.0.0/16`; `R4` Permitir Invitados → `0.0.0.0/0`; `R5` Permitir Docentes → `10.20.0.0/16`; `R6` Denegar implícito final.

| Origen → Destino | Protocolo / Puerto | Regla aplicada | Decisión |
| --- | --- | --- | --- |
| `10.10.20.15 → 10.10.50.10` | `tcp/443` | `R2` | **PERMIT** (acceso al portal) |
| `10.10.20.15 → 10.10.50.10` | `tcp/22` | `R3` | **DENY** (aislamiento de gestión) |
| `10.10.20.15 → 10.10.10.20` | `icmp` | `R3` | **DENY** (Invitados aislados de Docentes) |
| `10.10.20.15 → 198.51.100.20` | `tcp/443` | `R4` | **PERMIT** (Internet pública) |
| `10.10.10.20 → 10.20.128.5` | `tcp/443` | `R5` | **PERMIT** (Sede A → Sede B) |
| `10.10.50.10 → 10.10.10.20` | `tcp/445` | `R6` | **DENY** (denegación implícita) |

*(Pregunta de evaluación: ¿qué se rompe si inviertes el orden y colocas `R4` antes de `R3`? → `10.10.20.15 → 10.10.10.20` coincidiría con `0.0.0.0/0` y rompería el aislamiento de invitados.)*
