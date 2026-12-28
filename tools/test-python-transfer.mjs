#!/usr/bin/env node
/**
 * Verifica el banco de transferencia de Python (data/python-transfer.json)
 * ejecutando todas las soluciones de referencia y casos borde en Python real.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PYTHON_BIN } from "./python-bin.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data/python-transfer.json"), "utf8"));
assert.equal(data.modules.length, 18, "Se esperan 18 módulos M1–M18");
assert.ok(data.modes.estudio && data.modes.sin_ayudas, "Debe separar modo estudio y sin ayudas");

const py = `
import json
data = json.load(open("data/python-transfer.json", encoding="utf-8"))
checked = 0
for m in data["modules"]:
    assert len(m["topics"]) == 2, m["moduleId"]
    assert len(m["implement"]["hints"]) == 2, m["moduleId"]
    ns = {}
    exec(m["implement"]["reference"], ns)
    fn = ns["resolver"]
    for case in m["implement"]["tests"]:
        *args, expected = case
        got = fn(*args)
        if isinstance(got, tuple): got = list(got)
        assert got == expected, f"{m['moduleId']} {args}: {got} != {expected}"
        checked += 1
print(f"OK {len(data['modules'])} modulos, {checked} casos borde verificados en Python")
`;
const res = spawnSync(PYTHON_BIN, ["-c", py], { cwd: ROOT, encoding: "utf8" });
assert.equal(res.status, 0, res.stderr || res.stdout);
console.log(`✅ test-python-transfer: ${res.stdout.trim()}`);
