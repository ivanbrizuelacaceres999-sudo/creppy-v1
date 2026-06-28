  // =====================================================
  // 📅 RESERVACIONES.JS — VERSIÓN COMPLETA 2025
  // Con teléfono, seña, método de pago de seña,
  // calendario, contador mensual y tarjetas funcionales
  // =====================================================


  window.addEventListener("DOMContentLoaded", () => {

    const contenedor = document.getElementById("reservaciones-container");
    const contenedorDia = document.getElementById("reservas-del-dia");
    const btnNuevaReserva = document.getElementById("btn-nueva-reserva");

    const isElectron = !!window.electronAPI;

    let reservas = [];
    let calendarioFecha = new Date();
    let fechaSeleccionada = null;


    const metodosPago = [
      "Efectivo",
      "QR",
      "Tarjeta",
      "Transferencia",
      "Sin definir"
    ];

    const opcionesDecoracion = [
      { nombre: "Combo 1", precio: 60000 },
      { nombre: "Opción 2", precio: 10000 },
      { nombre: "Opción 3", precio: 10000 }
    ];

    const opcionesCombos = [
      { nombre: "Combo de 60.000 GS", precio: 10000 },
      { nombre: "Combo de 80.000 GS", precio: 10000 },
    
    ];
  if (!window.electronAPI) {
    const socket = io();

    socket.on("reservas-actualizadas", () => {
      console.log("🔄 reservas-actualizadas (web) → recargando reservas");
      cargarReservas();

      if (fechaSeleccionada) {
        mostrarReservasDelDia(fechaSeleccionada);
      }
    });
  }
    // =====================================================
    // 🔥 CARGAR RESERVAS
    // =====================================================
  // =====================================================
  // 🔥 CARGAR RESERVAS (ELECTRON + WEB, MISMA FUNCIÓN)
  // =====================================================
  async function cargarReservas() {
    try {
      // 🖥️ Electron → IPC
      if (window.electronAPI?.obtenerReservas) {
        reservas = await window.electronAPI.obtenerReservas();

      // 🌐 Web → API REST
      } else {
        const res = await fetch("/api/reservas");
        reservas = await res.json();
      }

      // 🔒 Normalizar por si acaso
      if (!Array.isArray(reservas)) reservas = [];

    } catch (err) {
      console.error("❌ Error cargando reservas:", err);
      reservas = [];
    }

    // 🔁 Render normal
    renderLista();
    renderCalendario();
  }

    // =====================================================
    // 📅 CALENDARIO CON CONTADOR MENSUAL
    // =====================================================
    function renderCalendario() {
      const divCal = document.getElementById("reservaciones-calendario");
      if (!divCal) return;

      const año = calendarioFecha.getFullYear();
      const mes = calendarioFecha.getMonth();

      const primerDia = new Date(año, mes, 1).getDay();
      const diasMes = new Date(año, mes + 1, 0).getDate();

      const mesISO = `${año}-${String(mes + 1).padStart(2, "0")}`;
      const cantidadMes = reservas.filter(r => r.fecha.startsWith(mesISO)).length;

      let html = `
        <h2 class="contador-mes">
          Cantidad de reservas este mes: <b>${cantidadMes}</b>
        </h2>

        <div class="cal-header">
          <button id="cal-prev">◀</button>
          <span class="cal-titulo">
            ${calendarioFecha.toLocaleString("es-ES", { month: "long", year: "numeric" })}
          </span>
          <button id="cal-next">▶</button>
        </div>

        <div class="cal-grid">
          <div>Dom</div><div>Lun</div><div>Mar</div>
          <div>Mié</div><div>Jue</div><div>Vie</div><div>Sáb</div>
      `;

      for (let i = 0; i < primerDia; i++)
        html += `<div class="cal-empty"></div>`;

      for (let dia = 1; dia <= diasMes; dia++) {
        const fechaISO = `${año}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
        const hayReserva = reservas.some(r => r.fecha.startsWith(fechaISO));

        html += `
          <div class="cal-dia ${hayReserva ? "con-reserva" : ""}" data-fecha="${fechaISO}">
            ${dia}
          </div>
        `;
      }

      html += `</div>`;
      divCal.innerHTML = html;

      document.getElementById("cal-prev").onclick = () => {
        calendarioFecha.setMonth(calendarioFecha.getMonth() - 1);
        renderCalendario();
      };

      document.getElementById("cal-next").onclick = () => {
        calendarioFecha.setMonth(calendarioFecha.getMonth() + 1);
        renderCalendario();
      };

      document.querySelectorAll(".cal-dia").forEach(d => {
        d.addEventListener("click", () => {
          fechaSeleccionada = d.dataset.fecha; 
          mostrarReservasDelDia(d.dataset.fecha);
        });
      });
    }

    // =====================================================
    // 📌 MOSTRAR RESERVAS DE UN DÍA
    // =====================================================
    function mostrarReservasDelDia(fechaISO) {
      const lista = reservas.filter(r => r.fecha.startsWith(fechaISO));

      contenedorDia.innerHTML = `
        <h2>Reservas del ${fechaISO}</h2>
        ${
          lista.length === 0
            ? "<p>No hay reservas este día.</p>"
            : lista.map(r => renderReservaCard(r)).join("")
        }
      `;
    }

    // =====================================================
    // 🎨 TARJETA COMPLETA DE RESERVA
    // =====================================================
  function renderReservaCard(r) {

    const totalDeco = r.decoracion ? r.decoracion.precio * r.personas : 0;
    const totalCombo = r.combo ? r.combo.precio * r.personas : 0;
    const totalBuffet = r.bufet ? r.bufet.precio : 0;

    return `
      <div class="reserva-card" data-id="${r._id}">
        <h3>${r.nombreCliente}</h3>

        <p><strong>Teléfono:</strong> ${r.telefono || "-"}</p>
        <p><strong>Seña:</strong> Gs ${r.senia || 0}</p>
        <p><strong>Método seña:</strong> ${r.metodoPagoSenia || "-"}</p>

        <p><strong>Fecha y hora:</strong> ${r.fecha}</p>
        <p><strong>Personas:</strong> ${r.personas}</p>

        ${r.decoracion
          ? `<p><strong>Decoración:</strong> ${r.decoracion.nombre}</p>`
          : ""
        }

        ${r.combo
          ? `<p><strong>Combo:</strong> ${r.combo.nombre}</p>`
          : ""
        }

        ${r.descripcionConsumicion
          ? `
            <div class="consumicion-resumen">
              <strong>Consumición:</strong>
              <pre>${r.descripcionConsumicion}</pre>
            </div>
          `
          : ""
        }

        ${
          r.notas && r.notas.trim() !== ""
            ? `<p><strong>Notas:</strong> ${r.notas}</p>`
            : ""
        }

        <p><strong style="color:#7A1FA2">TOTAL:</strong> Gs ${r.total}</p>

        <div class="acciones-reserva">
          <button class="reserv-imprimir" data-id="${r._id}">🖨️ Imprimir</button>

          <button class="seleccionar-metodo" data-id="${r._id}">
            💳 Seleccionar método
          </button>

          <button class="reserv-pagada" data-id="${r._id}">
            ✅ Reserva pagada
          </button>

          <button class="cancelar-reserva" data-id="${r._id}">
            ❌ Eliminar reserva
          </button>
        </div>
      </div>
    `;
  }

function generarTicketHTML_Reserva(reserva) {
  const fechaImpresion = new Date().toLocaleString("es-ES");
  const restante = reserva.total - (reserva.senia || 0);

  return `
    <div style="font-family: monospace; font-size:13px; width:100%; margin:0; padding:0 4px; box-sizing:border-box; white-space: pre-line;">

RESERVA

${reserva.nombreCliente}
Teléfono: ${reserva.telefono || "-"}

Seña: Gs ${reserva.senia || 0}

Método seña: ${reserva.metodoPagoSenia || "-"}

Fecha y hora: ${reserva.fecha}

Personas: ${reserva.personas}

${reserva.combo ? `Combo: ${reserva.combo.nombre}\n` : ""}

${reserva.descripcionConsumicion ? `Consumición:\n${reserva.descripcionConsumicion}\n` : ""}

${reserva.notas ? `Notas: ${reserva.notas}\n` : ""}

TOTAL: Gs ${reserva.total}
Restante: Gs ${restante}

Impreso: ${fechaImpresion}
    </div>
  `;
}
    // =====================================================
    // 🎨 LISTA COMPLETA (OCULTA)
    // =====================================================
    function renderLista() {
      contenedor.innerHTML = `
        <div id="lista-reservas" style="display:none">
          ${
            reservas.length === 0
              ? "<p class='vacio'>No hay reservaciones aún.</p>"
              : reservas.map(r => renderReservaCard(r)).join("")
          }
        </div>
      `;
    }

    // =====================================================
    // ⭐ NUEVA RESERVA
    // =====================================================
    if (btnNuevaReserva) {
      btnNuevaReserva.onclick = abrirModalNuevaReserva;
    }
function abrirModalNuevaReserva() {
  const modal = document.createElement("div");
  modal.className = "modal-reserva";

  const productos = window.productosVenta || [];
  const norm = (v) => String(v || "").trim().toLowerCase();
  const obtenerCategoria = (cat) =>
    productos.filter(p => norm(p.categoria) === norm(cat));

  const bocaditosDulces = obtenerCategoria("Baby Shower Dulce").map(p => p.nombre);
  const bocaditosSalados = obtenerCategoria("Baby Shower Salado").map(p => p.nombre);

  const opcionesCombos = obtenerCategoria("Combos Baby Shower").map(p => ({
    nombre: p.nombre,
    precio: Number(p.precio || 0)
  }));

  const opcionesDecoracion = obtenerCategoria("Decoracion Baby Shower").map(p => ({
    nombre: p.nombre,
    precio: Number(p.precio || 0)
  }));

  const opcionesTorta = obtenerCategoria("Tortas").map(p => p.nombre);

  let bocaditosSaladosElegidos = [];
  let bocaditosDulcesElegidos = [];

  modal.innerHTML = `
    <div class="modal-content animated-modal">
      <button class="modal-close-btn">✖</button>
      <h2>🎉 Nueva Reserva Baby Shower</h2>

      <input type="text" id="res-nombre" placeholder="Nombre">
      <input type="text" id="res-telefono" placeholder="Teléfono">
      <input type="number" id="res-senia" value="0" placeholder="Seña">

      <select id="res-metodo-senia">
        <option>Efectivo</option>
        <option>QR</option>
        <option>Tarjeta</option>
        <option>Transferencia</option>
        <option>Sin definir</option>
      </select>

      <input type="date" id="res-fecha">
      <input type="time" id="res-hora">
      <input type="number" id="res-personas" min="1" value="1">

      <select id="res-decoracion">
        <option value="">Sin decoración</option>
        ${opcionesDecoracion.map((op, i) =>
          `<option value="${i}">${op.nombre}</option>`
        ).join("")}
      </select>

      <select id="res-combo">
        <option value="">Seleccionar combo</option>
        ${opcionesCombos.map((op, i) =>
          `<option value="${i}">${op.nombre}</option>`
        ).join("")}
      </select>

      <div id="bloques-combo" style="display:none; margin-top:15px">

        <div class="bloque-seccion">
          <h3>🍬 Bocaditos Dulces</h3>
          <div class="opciones-grid">
            ${bocaditosDulces.map(b =>
              `<label class="check-item">
                <input type="checkbox" value="${b}"> ${b}
              </label>`
            ).join("")}
          </div>
        </div>

        <div class="bloque-seccion">
          <h3>🥟 Bocaditos Salados (Elegir hasta 5)</h3>
          <div id="bloque-salados" class="opciones-grid">
            ${bocaditosSalados.map(b =>
              `<label class="check-item">
                <input type="checkbox" value="${b}"> ${b}
              </label>`
            ).join("")}
          </div>
        </div>

        <div class="bloque-seccion">
          <h3>🎂 Torta</h3>
          <select id="res-torta">
            <option value="">Sin torta</option>
            ${opcionesTorta.map(t =>
              `<option value="${t}">${t}</option>`
            ).join("")}
          </select>
        </div>

      </div>

      <h3 style="margin-top:15px">Total: Gs <span id="res-total">0</span></h3>

      <textarea id="res-notas" placeholder="Notas"></textarea>

      <div class="modal-actions">
        <button id="guardar-reserva">Guardar</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
  modal.querySelector(".modal-close-btn").onclick = () => modal.remove();

  const comboSelect = modal.querySelector("#res-combo");
  const bloquesCombo = modal.querySelector("#bloques-combo");
  const personasInput = modal.querySelector("#res-personas");
  const seniaInput = modal.querySelector("#res-senia");
  const decoracionSelect = modal.querySelector("#res-decoracion");
  const totalSpan = modal.querySelector("#res-total");

  function calcularTotal() {
    const comboIndex = comboSelect.value;
    if (!comboIndex) {
      totalSpan.textContent = "0";
      return;
    }

    const personas = Number(personasInput.value || 1);
    const senia = Number(seniaInput.value || 0);
    const precioCombo = opcionesCombos[comboIndex]?.precio || 0;
    const decoIndex = decoracionSelect.value;
    const precioDeco = decoIndex ? opcionesDecoracion[decoIndex]?.precio || 0 : 0;

    let total = (precioCombo * personas) + precioDeco - senia;
    if (total < 0) total = 0;

    totalSpan.textContent = total.toLocaleString("es-PY");
  }

  comboSelect.addEventListener("change", () => {
    bloquesCombo.style.display = comboSelect.value ? "block" : "none";
    calcularTotal();
  });

  personasInput.addEventListener("input", calcularTotal);
  seniaInput.addEventListener("input", calcularTotal);
  decoracionSelect.addEventListener("change", calcularTotal);

  modal.querySelector("#bloque-salados").addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;

    const val = e.target.value;

    if (e.target.checked) {
      if (bocaditosSaladosElegidos.length >= 5) {
        e.target.checked = false;
        return;
      }
      bocaditosSaladosElegidos.push(val);
    } else {
      bocaditosSaladosElegidos =
        bocaditosSaladosElegidos.filter(b => b !== val);
    }
  });

  modal.querySelector(".bloque-seccion").parentElement.addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;

    const val = e.target.value;

    if (e.target.closest(".bloque-seccion").innerText.includes("Dulces")) {
      if (e.target.checked) {
        bocaditosDulcesElegidos.push(val);
      } else {
        bocaditosDulcesElegidos =
          bocaditosDulcesElegidos.filter(b => b !== val);
      }
    }
  });

 modal.querySelector("#guardar-reserva").onclick = async () => {

  const nombreCliente = modal.querySelector("#res-nombre").value.trim();
  const fecha = modal.querySelector("#res-fecha").value;
  const hora = modal.querySelector("#res-hora").value;

  if (!nombreCliente || !fecha || !hora) return;

  const telefono = modal.querySelector("#res-telefono").value.trim();
  const senia = Number(seniaInput.value || 0);
  const metodoPagoSenia = modal.querySelector("#res-metodo-senia").value;
  const personas = Number(personasInput.value || 1);
  const comboIndex = comboSelect.value;
  const decoIndex = decoracionSelect.value;
  const torta = modal.querySelector("#res-torta")?.value || "";

  let combo = null;
  let decoracion = null;
  let descripcionConsumicion = "";
  let total = 0;

  if (comboIndex !== "") {

    if (bocaditosSaladosElegidos.length !== 5) return;

    combo = opcionesCombos[comboIndex];
    decoracion = decoIndex ? opcionesDecoracion[decoIndex] : null;

    total = (combo.precio * personas) +
      (decoracion ? decoracion.precio : 0) - senia;

    if (total < 0) total = 0;

    descripcionConsumicion = generarDescripcionConsumicion({
      combo,
      personas,
      bocaditosSalados: bocaditosSaladosElegidos,
      bocaditosDulces: bocaditosDulcesElegidos,
      torta
    });
  }

  const nuevaReserva = {
    nombreCliente,
    telefono,
    senia,
    metodoPagoSenia,
    fecha: `${fecha} ${hora}`,
    personas,
    combo,
    decoracion,
    bocaditosSalados: combo ? bocaditosSaladosElegidos : [],
    bocaditosDulces: combo ? bocaditosDulcesElegidos : [],
    torta: combo ? torta : "",
    descripcionConsumicion,
    total,
    notas: modal.querySelector("#res-notas").value.trim()
  };

  try {

    // 🔹 Guardar reserva normalmente
    await window.electronAPI.agregarReserva(nuevaReserva);

    // 🔵 Si hay seña → enviar al cierre (pero NO eliminar reserva)
    if (senia > 0) {
      const payload = {
        numero: "Seña Reserva",
        items: [
          {
            consumicion: `Seña reserva ${nombreCliente} (${fecha} ${hora})`,
            cantidad: 1,
            agregados: [],
            total: senia
          }
        ],
        pagos: [
          {
            id: Date.now().toString(),
            metodo: metodoPagoSenia,
            monto: senia
          }
        ],
        total: senia
      };

      window.electronAPI?.enviarCierreMesa(payload);
    }

    modal.remove();
    await cargarReservas();

  } catch (err) {
    console.error("❌ Error guardando reserva:", err);
  }
};
}
  function generarDescripcionConsumicion({
    combo,
    personas,
    bocaditosSalados = [],
    bocaditosDulces = [],
    torta = null
  }) {
    if (!combo) return "";

    const lineas = [];

    // ===============================
    // 🧾 CABECERA
    // ===============================
    lineas.push(`COMBO: ${combo.nombre}`);
    lineas.push("");

    // ===============================
    // 📦 INCLUYE (AMBOS COMBOS)
    // ===============================
    lineas.push("Incluye:");
    lineas.push("• 2 rondas de jugo");
    lineas.push(`• Café o chocolate caliente (1 por persona${personas ? ` — ${personas}` : ""})`);
    lineas.push("• Decoración de mesa");

    // ===============================
    // 🧁 BOCADITOS DULCES (FIJOS)
    // ===============================
    if (bocaditosDulces.length > 0) {
      lineas.push("");
      lineas.push("Bocaditos dulces:");
      bocaditosDulces.forEach(b => {
        lineas.push(`• ${b}`);
      });
    }

    // ===============================
    // 🥪 BOCADITOS SALADOS (ELEGIDOS)
    // ===============================
    if (bocaditosSalados.length > 0) {
      lineas.push("");
      lineas.push(`Bocaditos salados elegidos (${bocaditosSalados.length}):`);
      bocaditosSalados.forEach(b => {
        lineas.push(`• ${b}`);
      });
    }

    // ===============================
    // 🎂 EXTRAS SOLO COMBO 80K
    // ===============================
    if (combo.nombre.includes("80")) {
      lineas.push("");
      lineas.push("Extras:");
      lineas.push("• Cupcakes");

      if (torta) {
        lineas.push(`• Torta a elección: ${torta}`);
      }
      lineas.push("• Cartel para porta retrato");
    }

    return lineas.join("\n");
  }


    // =====================================================
    // 🛠️ EVENTOS BOTONES GLOBALES
    // =====================================================
    document.addEventListener("click", async (e) => {

     // ⭐ IMPRIMIR
const btnImprimir = e.target.closest(".reserv-imprimir");
if (btnImprimir) {
  const id = btnImprimir.dataset.id;

  const r = reservas.find(x => x._id.toString() === id);

  if (!r) {
    console.error("❌ Reserva no encontrada para imprimir");
    return;
  }

  console.log("🖨️ Imprimir reserva:", r);

  try {
    const html = generarTicketHTML_Reserva(r);
    await window.electronAPI.imprimirHTMLDirecto(html);
  } catch (err) {
    console.error("❌ Error imprimiendo reserva:", err);
  }

  return;
}

      // ⭐ MÉTODO DE PAGO
      const btnMetodo = e.target.closest(".seleccionar-metodo");
      if (btnMetodo) {
        const r = reservas.find(x => x._id.toString() === btnMetodo.dataset.id);
        if (r) abrirModalMetodoPago(r);
        return;
      }

      // ⭐ MARCAR COMO PAGADA
    // ⭐ MARCAR COMO PAGADA
// ⭐ MARCAR COMO PAGADA
const btnPagada = e.target.closest(".reserv-pagada");
if (btnPagada) {
  const id = btnPagada.dataset.id;
  const r = reservas.find(x => x._id.toString() === id);
  if (!r) return;

  if (!r.metodoPago) {
    abrirModalMetodoPago(r);
    return;
  }

  const personas = Number(r.personas || 1);
  const totalFinal = Math.round(Number(r.total || 0));

  const payload = {
    numero: "Reserva",
    items: [
      {
        consumicion: r.combo?.nombre || "Reserva",
        cantidad: personas,
        agregados: [],
        total: (r.combo?.precio || 0) * personas
      }
    ],
    pagos: [
      {
        id: Date.now().toString(),
        metodo: r.metodoPago,
        monto: totalFinal
      }
    ],
    total: totalFinal
  };

  // 🔥 MISMO CIERRE QUE MESAS
  window.electronAPI?.enviarCierreMesa(payload);

  await window.electronAPI.eliminarReserva(id);

  reservas = reservas.filter(x => x._id.toString() !== id);
  renderLista();
  renderCalendario();
  contenedorDia.innerHTML = "";
  return;
}

      // ⭐ CANCELAR RESERVA
      const btnCancelar = e.target.closest(".cancelar-reserva");
      if (btnCancelar) {
        const id = btnCancelar.dataset.id;

        await window.electronAPI.eliminarReserva(id);

        reservas = reservas.filter(x => x._id.toString() !== id);
        renderLista();
        renderCalendario();
        contenedorDia.innerHTML = "";
        return;
      }
    });

    // =====================================================
    // 🟣 MODAL MÉTODO DE PAGO
    // =====================================================
    function abrirModalMetodoPago(reserva) {

      const modal = document.createElement("div");
      modal.className = "modal-reserva";

      modal.innerHTML = `
        <div class="modal-content animated-modal">
          <button class="modal-close-btn">✖</button>

          <h2>Método de Pago</h2>

          <label>Seleccioná método:</label>
          <select id="sel-metodo">
            ${metodosPago.map(m => `<option value="${m}">${m}</option>`).join("")}
          </select>

          <div class="modal-actions">
            <button id="confirmar-pago">Guardar</button>
          </div>
        </div>
      `;

      document.body.appendChild(modal);

      modal.querySelector(".modal-close-btn").onclick = () => modal.remove();

      modal.querySelector("#confirmar-pago").onclick = () => {
        reserva.metodoPago = document.getElementById("sel-metodo").value;
        modal.remove();
      };
    }

    // =====================================================
    // 🟣 INICIO
    // =====================================================
      // =====================================================
  // 🔌 SOCKET.IO — SINCRONIZAR RESERVAS EN TIEMPO REAL (WEB)
  // =====================================================
  if (!window.electronAPI && window.io) {
    const socket = window.io();

    socket.on("reservas-actualizadas", () => {
      console.log("🔄 reservas-actualizadas (web) → recargando reservas");
      cargarReservas();
    });
  }

    cargarReservas().then(() => {
      renderCalendario();
    });

  })