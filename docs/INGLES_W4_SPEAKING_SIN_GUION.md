# Inglés · W4: Speaking sin guion

**Base:** `5dabdf6` (`main`). **Archivos:** [speaking-sin-guion.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/speaking-sin-guion.json) · [test-speaking-sin-guion.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-speaking-sin-guion.mjs).

## Qué se implementó

- **3 conversaciones sin guion (`A2`, `B2`, `C1`)** con **meta compartida y restricciones distintas** para Participante A y Participante B.
- **Repregunta obligatoria** en `B2` y `C1` para negociar y justificar concesiones.
- **Política explícita:**
  - Pronunciación se mantiene como práctica separada (`ingles/data/speaking.json`).
  - **Prohibida la similitud de voz** como métrica de competencia conversacional.
  - Grabación voluntaria local o práctica en pareja + modelo posterior revelado **después** del intento.
- **Verificación:** `node ingles/tools/test-speaking-sin-guion.mjs`: **PASS** · `node ingles/tools/validate-speaking.mjs`: **PASS**.
