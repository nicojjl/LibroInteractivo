# Ruta de estudio y auditoría de certámenes · Python (Encargos 51–59)

- **Alcance real del curso:** 165 capítulos, 376 ejercicios, 23 certámenes publicados de 90 min (verificados por `npm run test:certamenes`: **901 casos ejecutados en Python**; salida fija obtiene **8.75–16.67/50**, máximo `16.67/50` en `m17 P2` y `15.42/50` en `m12 P1`).
- **Integridad preservada:** `content/` y los 23 certámenes permanecen sin modificaciones que alteren los hashes de `test:baseline` ni los intentos guardados.

## 51 · Ruta semanal sugerida y prerrequisitos reales

| Semanas | Módulos | Prerrequisitos reales | Salida práctica alcanzable |
|---|---|---|---|
| **1–2** | M0–M2 (Fundamentos, variables, condicionales, listas) | Ninguno | Calculadora de consumo eléctrico / presupuesto de laboratorio con validación básica. |
| **3–4** | M3–M5 (Bucles, diccionarios, funciones) | M1–M2 | Procesador de inventario por SKU que detecta duplicados y entradas vacías. |
| **5–6** | M6–M8 (Excepciones, archivos CSV/JSON, depuración) | M3–M5 | Importador/validador de registros CSV/JSON con reporte de filas inválidas. |
| **7–9** | M9–M12 (Clases, invariantes, pruebas y módulos) | M5–M8 | Modelo de objetos de dispositivos/tickets con pruebas unitarias de casos inválidos. |
| **10–12** | M13–M18 + rutas (`mdb`, `mauto`, `mweb`, `mdatos`, `mportafolio`) | M8–M12 | Cadena Mini Banco `v1 → v10` (verificada en `check:links`) y portafolio defendible. |

**Milestone temprano (fin de semana 4):** al terminar M1–M4 el estudiante ya puede resolver tareas útiles de automatización local sin depender de clases ni frameworks externos.

## 52–58 · Mini proyectos guiados y casos de estado/depuración

Los encargos guiados con contexto laboral ficticio (informática, telemática, electrónica y datos), intento autónomo, pistas graduadas, traza de estado y verificación con datos nuevos están versionados en [python-mini-proyectos.json](file:///d:/----/opt-auditoria-0f1b6c6/data/python-mini-proyectos.json) y ejecutados con Python 3 real:

- **MP-M1 (Electrónica):** Balance de potencia y umbral de alerta de un banco de baterías (traza de evaluación y estado).
- **MP-M3 (Inventario):** Agregación con `dict` y `list` sobre entradas vacías, duplicados y cantidades negativas.
- **MP-M5 (Telemática):** Refactorizar una función monolítica que mezcla lectura, cálculo y formato en tres funciones puras comprobables.
- **MP-M7 (Datos):** Importador CSV/JSON con archivo vacío, fila inválida y escritura segura (sin estado parcial).
- **MP-M9 (Soporte):** Comparación función simple vs clase `Ticket` con invariantes (`cerrar()` idempotente, transición inválida rechazada).
- **MP-DEBUG (Transferencia):** Caso lógico de rango/off-by-one con entrada mínima que demuestra el bug y explicación de por qué el parche basta.

## 59 · Calidad de los 23 certámenes de 90 minutos

Verificado mediante `npm run test:certamenes`:
- Todos los problemas publicados exigen combinar contenidos previos y mantienen contrato de entrada/salida, ejemplos y casos borde.
- El control anti-hardcode de `validate-certamenes` demuestra que **devolver una salida fija obtiene entre 8.75 y 16.67/50** (muy por debajo del umbral de aprobación; `m12 P1 = 15.42/50`, `m17 P2 = 16.67/50`, resto `<= 11.67/50`).
- La suite no impone un estilo único de implementación: evalúa comportamiento observable sobre múltiples entradas y conserva intactas las reglas de intentos, reloj y versiones previas.
