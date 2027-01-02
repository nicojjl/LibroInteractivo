# Evaluación de Funciones · Diseño y pruebas de borde

Módulo complementario de verificación autónoma (sin pasos guiados) centrado en:
1. Funciones puras (sin mutar listas/diccionarios recibidos).
2. Valores por defecto seguros (sin usar listas mutables como default).
3. Casos borde explícitos: lista vacía, duplicados, límites inclusivos/exclusivos y rechazo de tipos inválidos (`bool` no debe aceptarse como entero).

## Ejecución local

```bash
python -m unittest discover -s proyectos-guiados/evaluacion-funciones/tests -v
```
