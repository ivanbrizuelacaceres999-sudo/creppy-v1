// =====================================================
// 🟣 MONITOR — MesasActivas (ESTABLE + AGREGADOS OK)
// =====================================================

document.addEventListener("DOMContentLoaded", async () => {
  const contenedor = document.getElementById("monitor-mesas");
  if (!contenedor) return;

  let mesasMemoria = {};

  // =====================================================
  // ⏳ ESPERAR datos.js
  // =====================================================
  await new Promise(resolve => {
    const i = setInterval(() => {
      if (
        window.consumicionesSubmenus &&
        window.buscarPrecio &&
        window.agregados?.todos
      ) {
        clearInterval(i);
        resolve();
      }
    }, 50);
  });

  // =====================================================
  // 📥 CARGAR MESAS
  // =====================================================
  async function cargarMesas() {
    const mesas = await window.electronAPI.getMesasActivas();
    mesasMemoria = {};

    mesas.forEach(m => {
      const n = Number(m.numero);
      if (!Number.isInteger(n)) return;

      mesasMemoria[n] = {
        numero: n,
        usuario: m.usuario || "",
        items: Array.isArray(m.filas) ? m.filas : [],
        pagos: Array.isArray(m.pagos) ? m.pagos : []
      };
    });

    renderizar();
  }

  // =====================================================
  // 💾 GUARDAR
  // =====================================================
  async function guardarMesa(numero) {
    await window.electronAPI.editarMesaActiva(mesasMemoria[numero]);
  }

  // =====================================================
  // 💰 HELPERS SEGUROS
  // =====================================================
  function buscarPrecioAgregado(nombre) {
    if (!nombre) return 0;
    const n = String(nombre).toLowerCase();

    const ag = window.agregados.todos.find(
      a => a.nombre?.toLowerCase() === n
    );

    return ag ? Number(ag.precio) || 0 : 0;
  }

  function calcularPrecioAgregados(agregados = []) {
    return agregados.reduce((total, ag) => {
      if (typeof ag === "string") {
        return total + buscarPrecioAgregado(ag);
      }

      if (typeof ag === "object" && ag.nombre) {
        return total + buscarPrecioAgregado(ag.nombre);
      }

      return total;
    }, 0);
  }

  function calcularTotalMesa(items = []) {
    return items.reduce((acc, it) => acc + (it.total || 0), 0);
  }

  // =====================================================
  // 🆕 SELECT CONSUMICIÓN
  // =====================================================
  function crearSelectConsumicion(valorActual = "") {
    const s = document.createElement("select");
    s.className = "edit-consumicion";
    s.innerHTML = `<option value="">— Seleccionar —</option>`;

    window.consumicionesSubmenus.forEach(g => {
      const og = document.createElement("optgroup");
      og.label = g.sub;

      g.items.forEach(it => {
        const o = document.createElement("option");
        o.value = it.nombre;
        o.textContent = it.nombre;
        if (it.nombre === valorActual) o.selected = true;
        og.appendChild(o);
      });

      s.appendChild(og);
    });

    return s;
  }
function gs(valor = 0) {
  return Number(valor).toLocaleString("es-PY") + " Gs";
}

  // =====================================================
  // 🎨 RENDER (ESTABLE)
  // =====================================================
  function renderizar() {
  contenedor.innerHTML = "";

  Object.values(mesasMemoria).forEach(mesa => {
    if (!mesa.items.length) return;

    const div = document.createElement("div");
    div.className = "monitor-mesa";

    let filasHTML = "";

    mesa.items.forEach((item, idx) => {
      const precioBase = item.consumicion
        ? Number(window.buscarPrecio(item.consumicion)) || 0
        : 0;

      const precioAgregados = calcularPrecioAgregados(item.agregados);
      const precioUnitario = precioBase + precioAgregados;

      const cantidad = Number(item.cantidad) || 1;
      const total = cantidad * precioUnitario;

      item.precioUnitario = precioUnitario;
      item.total = total;

      filasHTML += `
        <tr data-idx="${idx}">
          <td>
            <input
              type="number"
              min="1"
              value="${cantidad}"
              class="edit-cantidad"
              data-numero="${mesa.numero}"
              data-idx="${idx}"
            />
          </td>
          <td class="celda-consumicion"></td>
          <td>
            ${(item.agregados || []).map(a => {
              const nombre = typeof a === "string" ? a : a?.nombre;
              const precio = buscarPrecioAgregado(nombre);
              return nombre ? `${nombre} (+${gs(precio)})` : "";
            }).join(", ") || "-"}
          </td>
          <td class="celda-unit">${gs(precioUnitario)}</td>
          <td class="celda-total">${gs(total)}</td>
          <td>
            <button
              class="btn-del-fila"
              data-numero="${mesa.numero}"
              data-idx="${idx}"
            >✖</button>
          </td>
        </tr>
      `;
    });

    const totalMesa = calcularTotalMesa(mesa.items);

    // 🪗 ACORDEÓN
    div.innerHTML = `
      <div class="monitor-header acordeon-header" data-numero="${mesa.numero}">
        <h3>Mesa ${mesa.numero}</h3>
        <span>Mozo: ${mesa.usuario || "?"}</span>
        <strong>Total: ${gs(totalMesa)}</strong>
      </div>

      <div class="acordeon-body" style="display:none">
        <table class="monitor-tabla">
          <thead>
            <tr>
              <th>Cant</th>
              <th>Producto</th>
              <th>Agregados</th>
              <th>Unit</th>
              <th>Total</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${filasHTML}</tbody>
        </table>

        <div class="monitor-total-mesa">
          <strong>Total a pagar: ${gs(totalMesa)}</strong>
        </div>
      </div>
    `;

    // 🪗 toggle acordeón
    const header = div.querySelector(".acordeon-header");
    const body = div.querySelector(".acordeon-body");

    header.onclick = () => {
      body.style.display =
        body.style.display === "none" ? "block" : "none";
    };

    // ❌ eliminar fila
    div.querySelectorAll(".btn-del-fila").forEach(b => {
      b.onclick = async () => {
        const n = Number(b.dataset.numero);
        const i = Number(b.dataset.idx);
        mesasMemoria[n].items.splice(i, 1);
        await guardarMesa(n);
        renderizar();
      };
    });

    // ✏️ editar cantidad
    div.querySelectorAll(".edit-cantidad").forEach(inp => {
      inp.onchange = async () => {
        const n = Number(inp.dataset.numero);
        const i = Number(inp.dataset.idx);
        mesasMemoria[n].items[i].cantidad = Number(inp.value) || 1;
        await guardarMesa(n);
        renderizar();
      };
    });

    // 🆕 editar consumición
    div.querySelectorAll("tbody tr").forEach(tr => {
      const idx = Number(tr.dataset.idx);
      const item = mesa.items[idx];
      const celda = tr.querySelector(".celda-consumicion");

      const sel = crearSelectConsumicion(item.consumicion);
      celda.appendChild(sel);

      sel.onchange = async () => {
        item.consumicion = sel.value;
        await guardarMesa(mesa.numero);
        renderizar();
      };
    });

    contenedor.appendChild(div);
  });
}


  window.electronAPI.onMesasCambiadas(cargarMesas);
  await cargarMesas();
});
