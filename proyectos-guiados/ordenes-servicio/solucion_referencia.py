"""Solución oficial alternativa con @dataclass (stdlib, JSON UTF-8)."""

from dataclasses import asdict, dataclass
import json
from pathlib import Path

ESTADOS_VALIDOS = ("pendiente", "cerrada")


@dataclass
class Orden:
    id: str
    equipo: str
    estado: str = "pendiente"

    def __post_init__(self):
        self.id = str(self.id).strip()
        self.equipo = str(self.equipo).strip()
        if not self.id or not self.equipo:
            raise ValueError("ID y equipo son obligatorios.")
        if self.estado not in ESTADOS_VALIDOS:
            raise ValueError(f"Estado inválido: {self.estado}")

    def a_dict(self):
        return asdict(self)

    @classmethod
    def desde_dict(cls, data):
        return cls(data["id"], data["equipo"], data["estado"])


def buscar_orden(ordenes, orden_id):
    return next((o for o in ordenes if o.id == str(orden_id).strip()), None)


def registrar_orden(ordenes, orden_id, equipo):
    if buscar_orden(ordenes, orden_id) is not None:
        raise ValueError(f"ID duplicado: {orden_id}")
    orden = Orden(orden_id, equipo, "pendiente")
    ordenes.append(orden)
    return orden


def cerrar_orden(ordenes, orden_id):
    orden = buscar_orden(ordenes, orden_id)
    if orden is None:
        return False
    orden.estado = "cerrada"
    return True


def cargar_ordenes(ruta="ordenes.json"):
    p = Path(ruta)
    if not p.exists():
        return []
    try:
        raw = json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise ValueError(f"Archivo JSON dañado en {p}: {exc}") from exc
    if not isinstance(raw, list):
        raise ValueError("Se esperaba una lista JSON de órdenes.")
    return [Orden.desde_dict(item) for item in raw]


def guardar_ordenes(ordenes, ruta="ordenes.json"):
    p = Path(ruta)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(
        json.dumps([o.a_dict() for o in ordenes], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


if __name__ == "__main__":
    for o in cargar_ordenes(Path("datos/ordenes_tildes.json")):
        print(f"{o.id} | {o.equipo} | {o.estado}")
