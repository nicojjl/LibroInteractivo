#!/usr/bin/env bash
# Genera un informe determinista de errores/advertencias desde un árbol de logs.
# Uso: generar-informe-logs.sh <dir_logs> <archivo_salida>
# Seguro ante espacios, entradas vacías y reejecución (escritura atómica con mv).
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "ERROR: uso esperado -> $0 <dir_logs> <archivo_salida>" >&2
  exit 2
fi

LOG_DIR="$1"
OUT_FILE="$2"

if [ ! -d "$LOG_DIR" ]; then
  echo "ERROR: el directorio de logs no existe: '$LOG_DIR'" >&2
  exit 3
fi

OUT_DIR="$(dirname "$OUT_FILE")"
mkdir -p "$OUT_DIR"

TMP_FILE="$(mktemp "${OUT_FILE}.tmp.XXXXXX")"
trap 'rm -f "$TMP_FILE"' EXIT

TOTAL_FILES=0
TOTAL_ERR=0
TOTAL_WARN=0

while IFS= read -r -d '' f; do
  TOTAL_FILES=$((TOTAL_FILES + 1))
  ERR_C="$(grep -c '\[ERROR\]' "$f" || true)"
  WARN_C="$(grep -c '\[WARN\]' "$f" || true)"
  TOTAL_ERR=$((TOTAL_ERR + ERR_C))
  TOTAL_WARN=$((TOTAL_WARN + WARN_C))
  printf '%s\tERROR=%s\tWARN=%s\n' "$(basename "$f")" "$ERR_C" "$WARN_C" >> "$TMP_FILE"
done < <(find "$LOG_DIR" -type f -name '*.log' -print0 | LC_ALL=C sort -z)

{
  printf 'FILES=%s\n' "$TOTAL_FILES"
  printf 'TOTAL_ERROR=%s\n' "$TOTAL_ERR"
  printf 'TOTAL_WARN=%s\n' "$TOTAL_WARN"
  if [ "$TOTAL_FILES" -gt 0 ]; then
    cat "$TMP_FILE"
  fi
} > "${TMP_FILE}.final"

mv -f "${TMP_FILE}.final" "$OUT_FILE"
