// =====================================================
// 🟣 MONITOR — selects + acordeón + imprimir + borrar mesa
// =====================================================

document.addEventListener("DOMContentLoaded", () => {
  console.log("🟣 Monitor iniciado");

  const contenedor = document.getElementById("monitor-mesas");
  if (!contenedor) return console.error("❌ No existe el div #monitor-mesas");

  const metodosPago = ["Efectivo", "Tarjeta", "QR", "Transferencia", "Sin definir"];

  // =====================================================
  // 🔧 Crear select simple (NO sincroniza con web)
  // =====================================================
  function crearSelectSimple(valorInicial = "") {
    const select = document.createElement("select");

    metodosPago.forEach(m => {
      const op = document.createElement("option");
      op.value = m;
      op.textContent = m;
      if (m === valorInicial) op.selected = true;
      select.appendChild(op);
    });

    return select;
  }

  // =====================================================
  // 📦 Enviar mesa al cierre
  // =====================================================
function enviarMesaDesdeMonitor(mesa, divMesa) {
  const items = [];
  let totalMesa = 0;
  let cantidadTotalProductos = 0;

  const filasDOM = divMesa.querySelectorAll("tbody tr");

  filasDOM.forEach(tr => {
    const cantidad =
      parseInt(tr.querySelector(".m-cant")?.textContent) || 0;

    const consumicion =
      tr.querySelector(".m-prod")?.textContent.trim() || "";

    const precioUnitario =
      parseInt(tr.querySelector(".m-unit")?.textContent) || 0;

    const total =
      parseInt(tr.querySelector(".m-total")?.textContent) || 0;

    const agregados =
      tr.querySelector(".m-agreg")
        ?.textContent.split(", ")
        .filter(a => a !== "-") || [];

    items.push({
      consumicion,
      agregados,
      cantidad,
      precioUnitario,
      total
    });

    totalMesa += total;
    cantidadTotalProductos += cantidad;
  });

  // ===============================
  // 🧠 VALIDACIÓN DE PAGOS (CLAVE)
  // ===============================
  mesa.pagos = mesa.pagos || [];

  const totalPagos = mesa.pagos.reduce(
    (acc, p) => acc + (parseInt(p.monto) || 0),
    0
  );

  // 👉 tomar el mensaje visual ya renderizado
  const errorDiv = divMesa.querySelector(".error-pagos");

  if (totalPagos !== totalMesa) {
    if (errorDiv) errorDiv.style.display = "block";
    return;
  }

  // si cuadra, ocultar el error por las dudas
  if (errorDiv) errorDiv.style.display = "none";

  // ===============================
  // 📦 OBJETO FINAL PARA CIERRE
  // ===============================
  const cierreMesa = {
    numero: mesa.numero,
    items,
    cantidadTotalProductos,
    total: totalMesa,
    pagos: mesa.pagos,
    fecha: new Date().toLocaleDateString("es-ES")
  };

  console.log("📤 [MONITOR] Enviando mesa al cierre:", cierreMesa);

  if (window.electronAPI) {
    window.electronAPI.enviarCierreMesa(cierreMesa);
    window.electronAPI.cerrarMesaDesdeMonitor(mesa.numero);
    setTimeout(() => divMesa.remove(), 50);
  }
}



  // =====================================================
  // 🖨️ IMPRIMIR MESA (Handler exclusivo para MONITOR)
  // =====================================================

// =====================================================
function imprimirMesa(mesa, divMesa) {
  if (!window.electronAPI) {
    console.error("❌ No existe electronAPI");
    return;
  }

  const filasDOM = divMesa.querySelectorAll("tbody tr");
  const items = [];
  let totalMesaNumero = 0;

  filasDOM.forEach(tr => {
    const cantidadNum = parseInt(tr.querySelector(".m-cant")?.textContent || "0") || 0;
    const consumicion = tr.querySelector(".m-prod")?.textContent.trim() || "";

    // Agregados
    const agregTxt = tr.querySelector(".m-agreg")?.textContent || "";
    const agregArr =
      agregTxt.trim() === "-" || agregTxt.trim() === ""
        ? []
        : agregTxt.split(",").map(a => a.trim()).filter(a => a.length > 0);

    const precioUnitNum = parseInt(tr.querySelector(".m-unit")?.textContent || "0") || 0;
    const totalNum = parseInt(tr.querySelector(".m-total")?.textContent || "0") || 0;

    totalMesaNumero += totalNum;

    items.push({
      cantidad: cantidadNum,
      consumicion,
      agregados: agregArr,
      precioUnit: precioUnitNum.toLocaleString("es-ES"),
      total: totalNum.toLocaleString("es-ES")
    });
  });

  // Estructura para generar el ticket
  const mesaParaTicket = {
    numero: mesa.numero,
    usuario: mesa.usuario || "Mozo",
    items,
    totalMesa: `${totalMesaNumero.toLocaleString("es-ES")} Gs`,
    metodoPagoTotal: "Sin definir",
    hora: new Date().toLocaleTimeString("es-ES")
  };

  // Ticket HTML (centrado, con Gs)
  const html = generarTicketHTML_Monitor(mesaParaTicket);

  window.electronAPI.imprimirHTMLDirecto(html)
    .then(res => {
      if (res.ok) {
        console.log("🟢 Ticket impreso desde MONITOR");
      } else {
        console.error("❌ Error de impresión (monitor):", res.error);
      }
    })
    .catch(err => {
      console.error("❌ Excepción al imprimir desde MONITOR:", err);
    });
}
function generarTicketHTML_Monitor(mesa) {
  const fecha = new Date().toLocaleString("es-ES");

  let itemsHTML = "";

  mesa.items.forEach(it => {
    itemsHTML += `
      <div style="margin-bottom:6px; text-align:left;">
        <div>
          ${it.cantidad}x ${it.consumicion} - ${it.total} Gs
        </div>
        ${it.agregados.map(a => `&nbsp;&nbsp;+ ${a}<br>`).join("")}
      </div>
    `;
  });

  return `
  <html>
    <body style="
      font-family: monospace;
      font-size: 14px;
      width: 260px;
      padding: 5px;
      text-align: center;
    ">

      <!-- ⭐ LOGO ESTILO TEXTO (GRANDE + ESPACIADO) -->
      <div style="
        font-size: 36px;
        font-weight: bold;
        letter-spacing: 4px;
        margin: 0;
        padding: 0;
      ">
      𝓒𝓻𝓮𝓹𝓹𝔂
      </div>

      <br><br><br><br> <!-- 4 saltos -->

      <strong>MESA ${mesa.numero}</strong><br>
      ${fecha}
      <hr>

      <div style="margin-top: 8px; text-align:left;">
        ${itemsHTML}
      </div>

      <hr>

      <div style="text-align:center; margin-top:4px;">
        <div style="font-size: 18px; font-weight: bold;">
          Total: ${mesa.totalMesa}
        </div>
      </div>

      <div style="text-align:center; margin-top:10px;">
        ¡Gracias por su compra!
      </div>

    </body>
  </html>
  `;
}




// =====================================================
// 🗑️ ELIMINAR MESA (COMO CIERRE, PERO SIN GUARDAR)
function eliminarSoloDeMonitor(divMesa, mesa) {
  console.log("🗑️ [MONITOR] Eliminando mesa sin guardar:", mesa.numero);

  if (window.electronAPI?.cerrarMesaDesdeMonitor) {
    window.electronAPI.cerrarMesaDesdeMonitor(mesa.numero);
  }

  divMesa.remove();
}


  // =====================================================
  // 🎨 Renderizar mesas (ACORDEÓN + botones nuevos)
  // =====================================================
function renderizarMesas(mesas) {
  contenedor.innerHTML = "";
  const lista = Array.isArray(mesas) ? mesas : Object.values(mesas);

  lista.forEach(mesa => {
    const div = document.createElement("div");
    div.className = "monitor-mesa";

    const totalMesa =
      mesa.filas?.reduce((acc, i) => acc + (i.total || 0), 0) || 0;

    // 🔑 asegurar estructura de pagos
    mesa.pagos = mesa.pagos || [];

    let filasHTML = "";
    (mesa.filas || []).forEach(item => {
      filasHTML += `
        <tr>
          <td class="m-cant">${item.cantidad}</td>
          <td class="m-prod">${item.consumicion}</td>
          <td class="m-agreg">${(item.agregados || []).join(", ") || "-"}</td>
          <td class="m-unit">${item.precioUnitario}</td>
          <td class="m-total">${item.total}</td>
        </tr>
      `;
    });

    div.innerHTML = `
      <div class="monitor-header">
        <h3>Mesa ${mesa.numero}</h3>
        <span class="monitor-usuario">Mozo: ${mesa.usuario || "?"}</span>
        <button class="btn-borrar-mesa">✖</button>
      </div>

      <div class="monitor-content">
        <table class="monitor-tabla">
          <thead>
            <tr>
              <th>Cant.</th>
              <th>Producto</th>
              <th>Agregados</th>
              <th>$ Unitario</th>
              <th>$ Total</th>
            </tr>
          </thead>
          <tbody>${filasHTML}</tbody>
        </table>

        <div class="monitor-total">
          Total: <strong>${totalMesa}</strong> Gs
        </div>

        <!-- 🆕 PAGOS -->
        <div class="monitor-pagos">
          <strong>Métodos de pago:</strong>

          <div class="lista-pagos"></div>

          <button class="btn-agregar-pago">➕ Agregar pago</button>

          <!-- ❌ ERROR CUANDO NO CUADRA -->
          <div class="error-pagos"
               style="display:none; color:#c0392b; margin-top:6px; font-weight:bold;">
            ❌ Los valores no cuadran con el total
          </div>
        </div>

        <button class="btn-imprimir">Imprimir</button>
        <button class="btn-enviar-cierre">Enviar al cierre</button>
      </div>
    `;

    // ===============================
    // ACORDEÓN
    // ===============================
    const header = div.querySelector(".monitor-header");
    header.addEventListener("click", (e) => {
      if (e.target.classList.contains("btn-borrar-mesa")) return;
      div.classList.toggle("open");
    });

    // ===============================
    // BORRAR MESA
    // ===============================
    div.querySelector(".btn-borrar-mesa").addEventListener("click", () => {
      eliminarSoloDeMonitor(div, mesa);
    });

    // ===============================
    // IMPRIMIR
    // ===============================
    div.querySelector(".btn-imprimir").addEventListener("click", () => {
      imprimirMesa(mesa, div);
    });

    // ===============================
    // RENDER PAGOS
    // ===============================
    const listaPagosDiv = div.querySelector(".lista-pagos");

    function renderPagos() {
      listaPagosDiv.innerHTML = "";

      if (!mesa.pagos.length) {
        listaPagosDiv.innerHTML = `<em>— Sin pagos cargados —</em>`;
        return;
      }

      mesa.pagos.forEach((pago, index) => {
        const row = document.createElement("div");
        row.className = "fila-pago";
        row.innerHTML = `
          <select class="pago-metodo">
            <option>Efectivo</option>
            <option>Tarjeta</option>
            <option>QR</option>
            <option>Transferencia</option>
          </select>
          <input type="number" class="pago-monto" placeholder="Monto" />
          <button class="btn-borrar-pago">❌</button>
        `;

        const selMetodo = row.querySelector(".pago-metodo");
        const inpMonto = row.querySelector(".pago-monto");

        selMetodo.value = pago.metodo;
        inpMonto.value = pago.monto;

        selMetodo.onchange = () => pago.metodo = selMetodo.value;
        inpMonto.oninput = () => pago.monto = parseInt(inpMonto.value) || 0;

        row.querySelector(".btn-borrar-pago").onclick = () => {
          mesa.pagos.splice(index, 1);
          renderPagos();
        };

        listaPagosDiv.appendChild(row);
      });
    }

    renderPagos();

    // ===============================
    // AGREGAR PAGO
    // ===============================
    div.querySelector(".btn-agregar-pago").addEventListener("click", () => {
      mesa.pagos.push({ metodo: "Efectivo", monto: 0 });
      renderPagos();
    });

    // ===============================
    // ENVIAR AL CIERRE
    // ===============================
    div.querySelector(".btn-enviar-cierre").addEventListener("click", () => {
      enviarMesaDesdeMonitor(mesa, div);
    });

    contenedor.appendChild(div);
  });
}




  // =====================================================
  // SYNC mesas
  // =====================================================
  if (window.electronAPI?.onMesasSync) {
    window.electronAPI.onMesasSync((mesas) => {
      renderizarMesas(mesas);
    });
  }

  // =====================================================
  // Mesa cerrada desde Electron
  // =====================================================
  if (window.electronAPI?.onMesaCerrada) {
    window.electronAPI.onMesaCerrada((numeroMesa) => {
      const divMesa = [...document.querySelectorAll(".monitor-mesa")]
        .find(m => m.querySelector("h3")?.textContent.includes(numeroMesa));

      if (divMesa) divMesa.remove();
    });
  }

});


// =====================================================
// ⭐ NUEVO — CIERRE DE CAJA → LIMPIAR TODO EL MONITOR
// =====================================================
if (window.electronAPI?.onCajaCerrada) {
  window.electronAPI.onCajaCerrada((data) => {
    console.log("🧹 [MONITOR] Caja cerrada → limpiando mesas", data);
    contenedor.innerHTML = "";
  });
}

