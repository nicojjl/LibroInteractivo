(function () {
  "use strict";
  const healthPill = document.getElementById("health-pill");
  const roomSel = document.getElementById("rs-room");
  const userSel = document.getElementById("rs-user");
  const dateInp = document.getElementById("rs-date");
  const slotSel = document.getElementById("rs-slot");
  const noteInp = document.getElementById("rs-note");
  const faultCb = document.getElementById("rs-fault-500");
  const form = document.getElementById("rs-form");
  const submitBtn = document.getElementById("rs-submit");
  const retryBtn = document.getElementById("rs-retry");
  const statusEl = document.getElementById("rs-status");
  const listEl = document.getElementById("rs-list");

  function setStatus(text, kind) {
    statusEl.textContent = text;
    statusEl.className = "status" + (kind ? ` is-${kind}` : "");
  }

  async function refreshHealth() {
    const res = await fetch("/api/health");
    const data = await res.json();
    healthPill.textContent = data.ok
      ? `✓ Servicio activo · DB ok · ${data.persistedCount} registros`
      : "✗ Servicio degradado";
  }

  async function loadRooms() {
    const res = await fetch("/api/rooms");
    const data = await res.json();
    roomSel.textContent = "";
    for (const r of data.rooms || []) {
      const opt = document.createElement("option");
      opt.value = r.id;
      opt.textContent = r.active ? `${r.name} (cap. ${r.capacity})` : `${r.name} [Inactiva]`;
      roomSel.appendChild(opt);
    }
  }

  async function loadReservations() {
    const res = await fetch("/api/reservations");
    const data = await res.json();
    const rows = data.reservations || [];
    listEl.textContent = "";
    if (!rows.length) {
      const li = document.createElement("li");
      li.className = "muted";
      li.textContent = "Sin reservas registradas todavía.";
      listEl.appendChild(li);
      return;
    }
    for (const r of rows) {
      const li = document.createElement("li");
      li.className = "item";
      li.dataset.resId = r.id;
      const txt = document.createElement("span");
      txt.textContent = `${r.id} · ${r.roomId} · ${r.date} ${r.slot} · ${r.status}${r.note ? ` · ${r.note}` : ""}`;
      li.appendChild(txt);
      if (r.status === "CONFIRMED") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-secondary";
        btn.textContent = "Cancelar";
        btn.addEventListener("click", async () => {
          const resp = await fetch(`/api/reservations/${encodeURIComponent(r.id)}/cancel`, {
            method: "PATCH",
            headers: { "X-Demo-User": userSel.value },
          });
          const body = await resp.json();
          if (resp.ok) {
            setStatus(`✓ Reserva ${r.id} cancelada.`, "ok");
            await loadReservations();
            await refreshHealth();
          } else {
            setStatus(`✗ HTTP ${resp.status}: ${body.message}`, "err");
          }
        });
        li.appendChild(btn);
      }
      listEl.appendChild(li);
    }
  }

  async function submitReservation(isRetry = false) {
    submitBtn.disabled = true;
    retryBtn.hidden = true;
    try {
      const headers = {
        "Content-Type": "application/json",
        "X-Demo-User": userSel.value,
      };
      if (faultCb.checked) headers["X-Simulate-Fault"] = "500";
      const resp = await fetch("/api/reservations", {
        method: "POST",
        headers,
        body: JSON.stringify({
          roomId: roomSel.value,
          date: dateInp.value,
          slot: slotSel.value,
          note: noteInp.value,
        }),
      });
      const body = await resp.json();
      if (resp.status === 201 || resp.status === 200) {
        setStatus(`✓ HTTP ${resp.status}: reserva ${body.id} guardada (${body.roomId} ${body.date} ${body.slot}).`, "ok");
        noteInp.value = "";
        await loadReservations();
        await refreshHealth();
      } else if (resp.status === 409) {
        setStatus(`✗ HTTP 409 Conflicto: ${body.message} No se creó duplicado.`, "err");
      } else if (resp.status === 422) {
        const detail = Object.values(body.fields || {}).join(" ");
        setStatus(`✗ HTTP 422 Validación: ${detail || body.message}`, "err");
      } else {
        setStatus(`✗ HTTP ${resp.status}: ${body.message} Tu borrador sigue intacto.`, "err");
        retryBtn.hidden = false;
      }
    } catch {
      setStatus("✗ Error de red al contactar la API. Tu borrador sigue intacto.", "err");
      retryBtn.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  }

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    submitReservation(false);
  });
  retryBtn.addEventListener("click", () => submitReservation(true));

  Promise.all([refreshHealth(), loadRooms(), loadReservations()]).catch(() => {
    healthPill.textContent = "✗ No se pudo conectar a la API local";
  });
})();
