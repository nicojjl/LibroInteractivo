# Diagnóstico real de Rust/WASM (`redes-rust-wasm`, desde `ffc18b9`)

Rama: `redes-rust-wasm` (sin push; publicación pendiente).  
Cambio local ajeno preservado: `docs/AUDITORIA_M1_M12.md`.

## 1. Verificación de toolchain y ejecución real del workflow existente

- **Host local (Windows):** `rustc=MISSING`, `cargo=MISSING`, `wasm-pack=MISSING`, `rustup=MISSING`. (`gcc`/`clang` presentes; `cl`/`link` MSVC ausentes; WSL no instalado.)
- **Reutilización del workflow existente (`.github/workflows/redes-wasm.yml`)** mediante `gh workflow run redes-wasm.yml -R nicojjl/LibroInteractivo --ref redes-rust-wasm` (sin hacer push de commits nuevos):
  - **Run real:** [`52026643211`](https://github.com/nicojjl/LibroInteractivo/actions/runs/52026643211) sobre `ffc18b994e2ddc8bb5fc286c110c5202657104fa`.
  - **Resultado:** **FALLÓ** (`exit code 101`) en el paso *Ejecutar pruebas unitarias Rust*, antes de ejecutar tests o compilar `.wasm`.
  - **Causa exacta en el log:** `error: the lock file .../rust/redes-wasm/Cargo.lock needs to be updated but --locked was passed to prevent this`. `rust/redes-wasm/` solo contenía `Cargo.toml`, `rust-toolchain.toml` y `src/lib.rs` (sin `Cargo.lock`).

## 2. Corrección preparada en el workflow (pendiente de push)

En `.github/workflows/redes-wasm.yml`:
1. Se quitó `--locked` en `cargo test` para permitir compilar y generar `Cargo.lock` en el runner hasta que `Cargo.lock` quede versionado en el repo.
2. Se añadió `actions/upload-artifact` (`redes-wasm-artifact`) para publicar:
   - `rust/redes-wasm/target/wasm32-unknown-unknown/release/redes_wasm.wasm`
   - `rust/redes-wasm/Cargo.lock` (para fijarlo y restaurar `--locked` en la siguiente corrida).

## 3. Brecha real para el recorrido completo en el laboratorio libre

El archivo `rust/redes-wasm/src/lib.rs` actual (`181` líneas, `schema_version = 1`) **solo exporta matemática IPv4/IPv6 sin estado**:
- `redes_schema_version() -> u32`
- `redes_same_subnet_u32(ip_a, pref_a, ip_b, pref_b) -> u32`

**Aún falta implementar (pendiente):**
1. Estado en Rust de dispositivos, interfaces, enlaces, caché ARP e IPv4.
2. Comandos ABI para **crear** equipos (2 PCs + switch), **conectar** puertos específicos (validando puerto ocupado / medio incompatible), **desconectar** enlaces, **configurar** IPv4 y **simular** ping devolviendo eventos ARP e ICMP.
3. Carga bajo demanda del `.wasm` desde el laboratorio libre preservando el presupuesto del libro (`test:budget` núcleo JS ≤ `120 KB`, `test:sw` shell ≤ `1,500,000 B`).
4. Prueba estricta en Chromium que falle ante cualquier fallback al motor JS y valide ping exitoso, puerto ocupado y enlace desconectado.
5. Comparativa de latencia/tamaño frente al benchmark de `ffc18b9` (`docs/BENCHMARK_REDES_REFERENCIA_V1.md`).

**Estado honesto:** no se compiló `.wasm` local ni remoto, no pasó `cargo test` y no se ejecutó recorrido Chromium sobre WASM. Para continuar sin falsos positivos se requiere autorización para publicar `redes-rust-wasm` (ejecutar el workflow corregido y descargar `redes-wasm-artifact`) o instalar la toolchain Rust `1.82.0` (`wasm32-unknown-unknown`) localmente.
