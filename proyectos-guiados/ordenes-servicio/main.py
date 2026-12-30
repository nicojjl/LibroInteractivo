"""Registro de órdenes de servicio técnico (Básico alto · M7–M10).

Formato de intercambio: lista JSON UTF-8 de diccionarios:
  [{"id": "O01", "equipo": "Router", "estado": "pendiente"}, ...]
"""

import json
from pathlib import Path

ESTADOS_VALIDOS = ("pendiente", "cerrada")
RUTA_DEFAULT = Path("ordenes.json")


class Orden:
    def __init__(self, orden_id, equipo, estado="pendiente"):
        orden_id = str(orden_id).strip()
        equipo = str(equipo).strip()
        if not orden_id:
            raise ValueError("El ID de la orden no puede estar vacío.")
        if not equipo:
            raise ValueError("El equipo no puede estar vacío.")
        if estado not in ESTADOS_VALIDOS:
            raise ValueError(f"Estado inválido: {estado}. Usa {ESTADOS_VALIDOS}.")
        self.id = orden_id
        self.equipo = equipo
        self.estado = estado

    def a_dict(self):
        return {
            "id": self.id,
            "equipo": self.equipo,
            "estado": self.estado,
        }

    @classmethod
    def desde_dict(cls, data):
        if not isinstance(data, dict):
            raise ValueError("Cada orden en el JSON debe ser un objeto.")
        for clave in ("id", "equipo", "estado"):
            if clave not in data:
                raise ValueError(f"Falta el campo obligatorio '{clave}'.")
        return cls(data["id"], data["equipo"], data["estado"])

    def __repr__(self):
        return f"Orden(id={self.id!r}, equipo={self.equipo!r}, estado={self.estado!r})"


def buscar_orden(ordenes, orden_id):
    objetivo = str(orden_id).strip()
    for orden in ordenes:
        if orden.id == objetivo:
            return orden
    return None


def registrar_orden(ordenes, orden_id, equipo):
    objetivo = str(orden_id).strip()
    if buscar_orden(ordenes, objetivo) is not None:
        raise ValueError(f"Ya existe una orden con ID '{objetivo}'.")
    nueva = Orden(objetivo, equipo, "pendiente")
    ordenes.append(nueva)
    return nueva


def cerrar_orden(ordenes, orden_id):
    orden = buscar_orden(ordenes, orden_id)
    if orden is None:
        return False
    orden.estado = "cerrada"
    return True


def cargar_ordenes(ruta=RUTA_DEFAULT):
    path = Path(ruta)
    if not path.exists():
        return []
    contenido = path.read_text(encoding="utf-8")
    try:
        datos = json.loads(contenido)
    except json.JSONDecodeError as exc:
        # No se sobrescribe el archivo dañado: se reporta explícitamente.
        raise ValueError(f"JSON inválido en '{path}': {exc.msg}") from exc
    if not isinstance(datos, list):
        raise ValueError("El archivo JSON debe contener una lista de órdenes.")
    return [Orden.desde_dict(item) for item in datos]


def guardar_ordenes(ordenes, ruta=RUTA_DEFAULT):
    path = Path(ruta)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = [orden.a_dict() for orden in ordenes]
    texto = json.dumps(payload, ensure_ascii=False, indent=2)
    path.write_text(texto, encoding="utf-8")


if __name__ == "__main__":
    lista = cargar_ordenes(Path("datos/ordenes_tildes.json"))
    for o in lista:
        print(f"{o.id} | {o.equipo} | {o.estado}")
