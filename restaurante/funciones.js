/* 🧩 DATOS: ahora usando submenús desde datos.js
// =====================================================


// 🟣 Submenús completos (Creppes Dulces, Waffles Salados, Cafés, etc.)
const subMenus = window.consumicionesSubmenus || [];

// 🟣 Lista PLANA de consumiciones para compatibilidad si la necesitás
const consumiciones = subMenus
  .map(grupo => grupo.items)
  .flat()
  .filter(i => i && i.nombre && typeof i.precio === "number");

// 🧈 Agregados (igual que antes, NO SE TOCA)
const agregadosLista = window.agregados?.todos || [];

// 💳 Métodos de pago (igual que antes)
const pagosLista = window.pagos || ["Efectivo", "Tarjeta", "Transferencia", "QR"];

// 💰 Helper — buscar precio por nombre (igual que antes)
function precioAgregadoPorNombre(nombre) {
  const a = agregadosLista.find(x => x.nombre === nombre);
  return a ? a.precio : 0;
}

// =====================================================
// 🎛️ SELECT NORMAL (para pagos, agregados, etc.)
// =====================================================
function crearMiSelect(container, opciones, placeholder = "--Seleccione--") {
  const selectDiv = document.createElement("div");
  selectDiv.classList.add("mi-select");

  const display = document.createElement("div");
  display.classList.add("mi-select-display");

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = placeholder;
  display.appendChild(input);
  selectDiv.appendChild(display);

  const ul = document.createElement("ul");
  ul.classList.add("mi-select-options");

  function cargarOpciones(lista) {
    ul.innerHTML = "";
    lista.forEach(op => {
      const li = document.createElement("li");
      li.textContent = op;
      ul.appendChild(li);

      li.addEventListener("click", () => {
        input.value = op;
        selectDiv.value = op;
        closeDropdown();
        input.dispatchEvent(new Event("change"));
      });
    });
  }

  cargarOpciones(opciones || []);

  function openDropdown() {
    const rect = input.getBoundingClientRect();
    ul.style.position = "absolute";
    ul.style.top = `${rect.bottom + window.scrollY}px`;
    ul.style.left = `${rect.left + window.scrollX}px`;
    ul.style.width = `${rect.width}px`;
    ul.style.maxHeight = "260px";
    ul.style.overflowY = "auto";
    ul.style.display = "block";

    if (!document.body.contains(ul)) {
      document.body.appendChild(ul);
    }
  }

  function closeDropdown() {
    ul.style.display = "none";
    if (document.body.contains(ul)) {
      document.body.removeChild(ul);
    }
  }

  display.addEventListener("click", (e) => {
    e.stopPropagation();
    if (ul.style.display === "block") closeDropdown();
    else openDropdown();
    input.focus();
  });

  input.addEventListener("input", () => {
    const filtro = input.value.toLowerCase();
    let visible = false;
    ul.querySelectorAll("li").forEach(li => {
      if (li.textContent.toLowerCase().includes(filtro)) {
        li.style.display = "block";
        visible = true;
      } else {
        li.style.display = "none";
      }
    });
    ul.style.display = visible ? "block" : "none";
  });

  document.addEventListener("click", (e) => {
    if (!selectDiv.contains(e.target)) closeDropdown();
  });

  selectDiv.value = "";
  container.appendChild(selectDiv);
  return selectDiv;
}

// =====================================================
// 🎛️ SELECT ACORDEÓN (SUBMENÚ → PRODUCTOS)
// =====================================================


function crearMiSelectAcordeon(container, subMenus, placeholder = "Seleccione") {
  const selectDiv = document.createElement("div");
  selectDiv.classList.add("mi-select");

  const display = document.createElement("div");
  display.classList.add("mi-select-display");

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = placeholder;
  display.appendChild(input);
  selectDiv.appendChild(display);

  const ul = document.createElement("ul");
  ul.classList.add("mi-select-options");

  function construirLista(filtro = "") {
    ul.innerHTML = "";
    const filtroLower = filtro.toLowerCase();

    subMenus.forEach(grupo => {
      const grupoTitulo = grupo.sub;
      const prodLista = grupo.items;

      const coincideGrupo = grupoTitulo.toLowerCase().includes(filtroLower);
      const productosFiltrados = prodLista.filter(p =>
        p.nombre.toLowerCase().includes(filtroLower)
      );

      if (!coincideGrupo && productosFiltrados.length === 0) return;

      const liGrupo = document.createElement("li");
      liGrupo.classList.add("grupo-title");
      liGrupo.textContent = grupoTitulo;

      const icon = document.createElement("span");
      icon.textContent = "▶"; // cerrado
      icon.style.float = "right";
      icon.style.fontSize = "12px";
      liGrupo.appendChild(icon);

      ul.appendChild(liGrupo);

      const subUl = document.createElement("ul");
      subUl.classList.add("grupo-items");
      subUl.style.display = "none"; // TODOS CERRADOS POR DEFECTO

      productosFiltrados.forEach(prod => {
        const liProd = document.createElement("li");
        liProd.textContent = prod.nombre;
        liProd.classList.add("producto-item");

        liProd.addEventListener("click", () => {
          input.value = prod.nombre;
          selectDiv.value = prod.nombre;
          closeDropdown();
          input.dispatchEvent(new Event("change"));
        });

        subUl.appendChild(liProd);
      });

      ul.appendChild(subUl);

      // Abrir/cerrar grupo
      liGrupo.addEventListener("click", (e) => {
        e.stopPropagation();

        const isOpen = subUl.style.display === "block";

        // cerrar todos
        ul.querySelectorAll(".grupo-items").forEach(g => g.style.display = "none");
        ul.querySelectorAll(".grupo-title span").forEach(i => i.textContent = "▶");

        if (!isOpen) {
          subUl.style.display = "block";
          icon.textContent = "▼";
        }
      });

      // Si hay filtro, mostrar directamente los que matchean
      if (filtro && (coincideGrupo || productosFiltrados.length > 0)) {
        subUl.style.display = "block";
        icon.textContent = "▼";
      }
    });
  }

  construirLista("");

  function openDropdown() {
    const rect = input.getBoundingClientRect();
    ul.style.position = "absolute";
    ul.style.top = `${rect.bottom + window.scrollY}px`;
    ul.style.left = `${rect.left + window.scrollX}px`;
    ul.style.width = `${rect.width}px`;
    ul.style.maxHeight = "260px";
    ul.style.overflowY = "auto";
    ul.style.display = "block";

    if (!document.body.contains(ul)) {
      document.body.appendChild(ul);
    }
  }

  function closeDropdown() {
    ul.style.display = "none";
    if (document.body.contains(ul)) {
      document.body.removeChild(ul);
    }
  }

  display.addEventListener("click", (e) => {
    e.stopPropagation();
    if (ul.style.display === "block") closeDropdown();
    else openDropdown();
    input.focus();
  });

  input.addEventListener("input", () => {
    const texto = input.value.trim().toLowerCase();
    construirLista(texto);
    openDropdown();
  });

  document.addEventListener("click", (e) => {
    if (!selectDiv.contains(e.target)) closeDropdown();
  });

  selectDiv.value = "";
  container.appendChild(selectDiv);

  return selectDiv;
}
*/
// =====================================================
// 🧩 ARMAR MESA COMPLETA (adaptado al acordeón)
// =====================================================
// 🧠 FUNCIONES BACKEND — MESAS
// SOLO Node / Mongo (NO window, NO document)
// =====================================================
const MesasActivas = require("./MesasActivas");

// 🌱 Seed mesas fijas 1–20 (FUENTE ÚNICA: MesasActivas)
async function seedMesas() {
  for (let i = 1; i <= 20; i++) {
    await MesasActivas.findOneAndUpdate(
      { numero: i },
      {
        $setOnInsert: {
          numero: i,
          estado: "cerrada",
          filas: [],
          pagos: [],
          usuario: "",
          ultimaActualizacion: new Date(),
        },
      },
      { upsert: true }
    );
  }
}

// 📦 Obtener mesas para el grid
async function obtenerMesas() {
  const mesas = await MesasActivas.find({}).lean();
  const map = {};
  mesas.forEach(m => (map[m.numero] = m));

  const res = [];
  for (let i = 1; i <= 20; i++) {
    const m = map[i];
    res.push({
      numero: i,
      estado: m?.estado || "cerrada",
      filas: m?.filas || [],
      pagos: m?.pagos || [],
      usuario: m?.usuario || "",
    });
  }
  return res;
}

// 💾 Guardar mesa
async function guardarMesaActiva(mesa) {
  const numero = Number(mesa.numero);
  await MesasActivas.findOneAndUpdate(
    { numero },
    {
      $set: {
        estado: "abierta",
        filas: mesa.filas || [],
        pagos: mesa.pagos || [],
        usuario: mesa.usuario || "",
        ultimaActualizacion: new Date(),
      },
    },
    { upsert: true }
  );
}

// 🔒 Cerrar mesa
async function cerrarMesa(numeroMesa) {
  const numero = Number(numeroMesa);
  await MesasActivas.updateOne(
    { numero },
    { $set: { estado: "cerrada", ultimaActualizacion: new Date() } }
  );
}

module.exports = {
  seedMesas,
  obtenerMesas,
  guardarMesaActiva,
  cerrarMesa,
};

/*

function activarPagosMesa(mesa, mesaDiv) {
  // asegurar estructura
  mesa.pagos = mesa.pagos || [];

  const listaPagosDiv = mesaDiv.querySelector(".lista-pagos");
  const btnAgregarPago = mesaDiv.querySelector(".btn-agregar-pago");
  const errorPagosDiv = mesaDiv.querySelector(".error-pagos");

  if (!listaPagosDiv || !btnAgregarPago) return;

  function renderPagos() {
    listaPagosDiv.innerHTML = "";

    if (!mesa.pagos.length) {
      listaPagosDiv.innerHTML = "<em>— Sin pagos cargados —</em>";
      return;
    }

    mesa.pagos.forEach((pago, index) => {
      const fila = document.createElement("div");
      fila.className = "fila-pago";

      fila.innerHTML = `
        <select class="pago-metodo">
          <option>Efectivo</option>
          <option>Tarjeta</option>
          <option>QR</option>
          <option>Transferencia</option>
        </select>

        <input type="number"
               class="pago-monto"
               placeholder="Monto"
               min="0" />

        <button class="btn-borrar-pago">❌</button>
      `;

      const selMetodo = fila.querySelector(".pago-metodo");
      const inpMonto = fila.querySelector(".pago-monto");

      selMetodo.value = pago.metodo || "Efectivo";
      inpMonto.value = pago.monto || 0;

      selMetodo.onchange = () => {
        pago.metodo = selMetodo.value;
      };

      inpMonto.oninput = () => {
        pago.monto = parseInt(inpMonto.value) || 0;
      };

      fila.querySelector(".btn-borrar-pago").onclick = () => {
        mesa.pagos.splice(index, 1);
        renderPagos();
      };

      listaPagosDiv.appendChild(fila);
    });
  }

  // ➕ agregar pago
  btnAgregarPago.onclick = () => {
    mesa.pagos.push({ metodo: "Efectivo", monto: 0 });
    renderPagos();
  };

  renderPagos();
}
function validarPagosMesa(mesa, mesaDiv) {
  const errorDiv = mesaDiv.querySelector(".error-pagos");
  const totalTexto = mesaDiv.querySelector(".mesa-total")?.textContent || "0";

  // sacar Gs y puntos
  const totalMesa = parseInt(
    totalTexto.replace(/[^\d]/g, "")
  ) || 0;

  const totalPagos = mesa.pagos.reduce(
    (acc, p) => acc + (parseInt(p.monto) || 0),
    0
  );

  if (!errorDiv) return;

  if (mesa.pagos.length === 0) {
    errorDiv.style.display = "none";
    return;
  }

  if (totalPagos !== totalMesa) {
    errorDiv.style.display = "block";
  } else {
    errorDiv.style.display = "none";
  }
}



// =====================================================
// 🖨️ IMPRIMIR MESA — NUEVA VERSIÓN (Electron directo)
// =====================================================

// =====================================================
// 🖨️ IMPRIMIR MESA — VERSIÓN PARA EL GESTOR (CORRECTA)
// =====================================================
function imprimirMesa(mesaDiv) {
  if (!window.electronAPI) {
    console.error("❌ No existe electronAPI");
    return;
  }

  // Número de mesa
  const numeroMesa =
    mesaDiv.querySelector(".mesa-header input")?.value.trim() || "¿?";

  const filasDOM = mesaDiv.querySelectorAll("tbody tr");
  const items = [];
  let totalMesa = 0;

  filasDOM.forEach(tr => {
    const cantidad =
      parseInt(tr.querySelector(".cantidad")?.value || "0") || 0;

    const consumicion =
      tr.querySelector(".consumicion-cell .mi-select-display input")
        ?.value.trim() || "";

    // ===============================
    // ➕ AGREGADOS (nombre + precio)
    // ===============================
    const agregInputs =
      tr.querySelectorAll(".agregados-cell .mi-select-display input");

    const agregados = Array.from(agregInputs)
      .map(a => {
        const nombre = a.value.trim();
        if (!nombre) return null;

        const precio =
          parseInt(a.dataset.precio || a.dataset.price || "0") || 0;

        return {
          nombre,
          precio
        };
      })
      .filter(a => a !== null);

    const precioUnit =
      parseInt(tr.querySelector(".precio-unitario")?.value || "0") || 0;

    const totalFila =
      parseInt(tr.querySelector(".fila-total")?.textContent || "0") || 0;

    totalMesa += totalFila;

    items.push({
      cantidad,
      consumicion,
      agregados,
      precioUnit: precioUnit.toLocaleString("es-ES"),
      total: totalFila.toLocaleString("es-ES")
    });
  });

  const mesaParaTicket = {
    numero: numeroMesa,
    items,
    totalMesa: `${totalMesa.toLocaleString("es-ES")} Gs`,
    hora: new Date().toLocaleTimeString("es-ES")
  };

  const html = generarTicketHTML_Gestor(mesaParaTicket);

  window.electronAPI
    .imprimirHTMLDirecto(html)
    .then(res => {
      if (res.ok) console.log("🟢 Ticket impreso desde GESTOR");
      else console.error("❌ Error imprimiendo desde GESTOR:", res.error);
    })
    .catch(err => console.error("❌ Excepción al imprimir:", err));
}

function generarTicketHTML_Gestor(mesa) {
  const fecha = new Date().toLocaleString("es-ES");

  let itemsHTML = "";

  mesa.items.forEach(it => {
    itemsHTML += `
      <div style="margin-bottom:6px; text-align:left;">
        <div>
          ${it.cantidad}x ${it.consumicion} - ${it.total} Gs
        </div>

        ${
          Array.isArray(it.agregados)
            ? it.agregados
                .map(a => {
                  // compatibilidad por si algún pedido viejo tiene string
                  if (typeof a === "string") {
                    return `&nbsp;&nbsp;+ ${a}<br>`;
                  }

                  if (a.precio > 0) {
                    return `&nbsp;&nbsp;+ ${a.nombre} (${a.precio.toLocaleString(
                      "es-ES"
                    )} Gs)<br>`;
                  }

                  return `&nbsp;&nbsp;+ ${a.nombre}<br>`;
                })
                .join("")
            : ""
        }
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

      <!-- ⭐ LOGO -->
      <div style="
        font-size: 36px;
        font-weight: bold;
        letter-spacing: 4px;
        margin: 0;
        padding: 0;
      ">
        𝓒𝓻𝓮𝓹𝓹𝔂
      </div>

      <br><br><br><br>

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
// ✅ EXPOSICIÓN GLOBAL
// =====================================================

window.agregarMesa = agregarMesa;
window.agregarFila = agregarFila;


// =====================================================
// 💰 CALCULAR PRECIOS
// =====================================================
function Precios(mesaDiv) {
  let totalMesa = 0;

  mesaDiv.querySelectorAll("tbody tr").forEach(fila => {

    // =====================================================
    // 1) CANTIDAD
    // =====================================================
    const cantidad = parseInt(fila.querySelector(".cantidad").value) || 0;

    // =====================================================
    // 2) PRODUCTO — SIEMPRE LEER DESDE EL INPUT DEL SELECT
    // =====================================================
    const inputProducto = fila.querySelector(".consumicion-cell .mi-select-display input");
    const nombreProducto = inputProducto ? inputProducto.value.trim() : "";

    let precioConsumicion = 0;

    if (nombreProducto) {
      // Buscar dentro de subMenus
      for (const grupo of subMenus) {
        const item = grupo.items.find(p => p.nombre === nombreProducto);
        if (item) {
          precioConsumicion = item.precio;
          break;
        }
      }
    }

    // =====================================================
    // 3) AGREGADOS — TAMBIÉN USAR INPUTS INTERNOS
    // =====================================================
    let precioAgregados = 0;

    fila.querySelectorAll(".agregados-cell .mi-select-display input").forEach(inp => {
      const nombreAgregado = inp.value.trim();
      const obj = agregadosLista.find(a => a.nombre === nombreAgregado);
      if (obj) precioAgregados += obj.precio;
    });

    // =====================================================
    // 4) PRECIO UNITARIO
    // =====================================================
    const precioUnitario = precioConsumicion + precioAgregados;
    fila.querySelector(".precio-unitario").value = precioUnitario;

    // =====================================================
    // 5) TOTAL DE LA FILA
    // =====================================================
    const totalFila = cantidad * precioUnitario;
    fila.querySelector(".fila-total").textContent = totalFila;

    totalMesa += totalFila;
  });

  // =====================================================
  // 6) TOTAL GENERAL
  // =====================================================
  mesaDiv.querySelector(".mesa-total").textContent =
    "Gs " + totalMesa.toLocaleString("es-ES");
}


// =====================================================
// 🛫 ENVIAR PEDIDO POR FILA
// =====================================================
function enviarMesa(btn) {
  const mesaEl = btn.closest(".mesa");
  if (!mesaEl) return;

  const numeroMesa = mesaEl.dataset.numeroMesa;
  if (!numeroMesa) {
    alert("La mesa no está asignada");
    return;
  }

  const pedidoEl = mesaEl.querySelector(".pedido");
  if (!pedidoEl) {
    alert("No hay pedidos para enviar");
    return;
  }

  // =====================================================
  // 📦 ARMAR SOLO LOS ÍTEMS NUEVOS (DELTA)
  // =====================================================
  const itemsParaEnviar = [];

  pedidoEl.querySelectorAll(".pedido-item").forEach(item => {
    const consumicion = item.dataset.consumicion;
    const cantidadTotal = Number(item.dataset.total || 0);
    const enviadoAntes = Number(item.dataset.enviado || 0);
    const delta = cantidadTotal - enviadoAntes;

    if (!consumicion || delta <= 0) return;

    let agregados = [];
    try {
      agregados = JSON.parse(item.dataset.agregados || "[]");
    } catch {
      agregados = [];
    }

    itemsParaEnviar.push({
      consumicion,
      cantidad: delta,
      agregados,
      entregado: false
    });

    item.dataset.enviado = cantidadTotal;
  });

  if (!itemsParaEnviar.length) {
    alert("No hay nuevos items para enviar a cocina");
    return;
  }

  // =====================================================
  // ⚠️ MAIN.JS ESPERA UN ARRAY DE PEDIDOS
  // =====================================================
  const payload = [
    {
      mesa: numeroMesa,
      items: itemsParaEnviar,
      enviadoEn: new Date().toISOString()
    }
  ];

  // =====================================================
  // 🚀 ENVÍO SEGÚN ENTORNO (FIX REAL ACÁ)
  // =====================================================
  if (window.electronAPI?.enviarPedidos) {
    // 🖥️ ELECTRON
    window.electronAPI.enviarPedidos(payload);

  } else {
    // 🌐 WEB → USAR API (NO socket directo)
    fetch("/api/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).catch(err => {
      console.error("❌ Error enviando pedido web:", err);
    });
  }

  console.log("🍳 Mesa enviada a cocina (solo ítems nuevos):", payload);
}






// -------------------- ENVIAR MESA AL CIERRE --------------------
// =====================================================
// 📦 ENVIAR MESA AL CIERRE (GESTOR / BOTÓN GUARDAR)
// =====================================================
function enviarMesaACierre(mesaDiv) {
  if (!mesaDiv) return;

  // -------------------------------
  // ✅ helper: convierte "Gs 100.000" / "100.000" / "100,000" -> 100000
  // -------------------------------
  function numGs(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    if (!v) return 0;
    const s = String(v)
      .replace(/\s/g, "")
      .replace(/Gs/gi, "")
      .replace(/\./g, "")     // miles con punto
      .replace(/,/g, "")      // miles con coma (por las dudas)
      .replace(/[^\d-]/g, ""); // limpia todo lo que no sea dígito
    const n = parseInt(s, 10);
    return Number.isFinite(n) ? n : 0;
  }

  // -------------------------------
  // 1) Armar mesa (tu función)
  // -------------------------------
  const mesa = armarMesaCompleta(mesaDiv);
  if (!mesa || !mesa.numero) return;

  // -------------------------------
  // 2) Adaptar items + total numérico REAL
  // -------------------------------
  const items = [];
  let totalMesa = 0;
  let cantidadTotalProductos = 0;

  (mesa.filas || []).forEach(f => {
    const cantidad = numGs(f.cantidad);
    const precioUnitario = numGs(f.precioUnitario);
    const total = numGs(f.total); // 👈 si viene "100.000" lo convierte bien

    items.push({
      consumicion: f.consumicion,
      agregados: f.agregados || [],
      cantidad,
      precioUnitario,
      total,
    });

    totalMesa += total;
    cantidadTotalProductos += cantidad;
  });

  // -------------------------------
  // 3) Leer pagos DESDE EL DOM (gestor)
  // (porque tu mesaDiv es el que tiene los inputs)
  // -------------------------------
  const pagos = [];

  const filasPagosDOM = mesaDiv.querySelectorAll(".lista-pagos .fila-pago");
  filasPagosDOM.forEach(fp => {
    const metodo = fp.querySelector(".pago-metodo")?.value || "Efectivo";
    const montoRaw = fp.querySelector(".pago-monto")?.value || "0";
    pagos.push({ metodo, monto: numGs(montoRaw) });
  });

  // asegurar array aunque no haya nada
  mesa.pagos = Array.isArray(pagos) ? pagos : [];

  // -------------------------------
  // 4) Validación pagos (igual que monitor)
  // -------------------------------
  const totalPagos = mesa.pagos.reduce((acc, p) => acc + numGs(p.monto), 0);

  const errorDiv = mesaDiv.querySelector(".error-pagos");
  if (errorDiv) errorDiv.style.display = "none";

  // 👇 clave: comparar contra totalMesa NUMÉRICO
  if (totalPagos !== totalMesa) {
    if (errorDiv) errorDiv.style.display = "block";
    console.warn("❌ Pagos no cuadran:", { totalPagos, totalMesa, pagos: mesa.pagos });
    return;
  }

  // -------------------------------
  // 5) Objeto final para cierre (con pagos nuevos)
  // -------------------------------
  const cierreMesa = {
    numero: mesa.numero,
    items,
    cantidadTotalProductos,
    total: totalMesa,
    pagos: mesa.pagos,
    fecha: new Date().toLocaleDateString("es-ES")
  };

  console.log("📤 [GESTOR] Enviando mesa al cierre:", cierreMesa);

  // -------------------------------
  // 6) Enviar al cierre (Electron)
  // -------------------------------
  if (window.electronAPI?.enviarCierreMesa) {
    window.electronAPI.enviarCierreMesa(cierreMesa);

    if (window.electronAPI?.cerrarMesaDesdeMonitor) {
      window.electronAPI.cerrarMesaDesdeMonitor(mesa.numero);
    }

    setTimeout(() => {
      if (mesaDiv && mesaDiv.parentNode) mesaDiv.remove();
    }, 80);

    return;
  }

  console.warn("⚠️ enviarMesaACierre: electronAPI no disponible");
}





// =====================================================
// 🟣 ESCUCHAR "mesa-cerrada" CUANDO EL SOCKET ESTÉ LISTO
// =====================================================
function registrarListenerMesaCerrada() {
  if (!window.socket) return;

  console.log("🟣 Listener 'mesa-cerrada' ACTIVO (FIX)");

  window.socket.on("mesa-cerrada", (numeroMesa) => {
    console.log("🧹 Mesa cerrada recibida en Web:", numeroMesa);

    document.querySelectorAll(".mesa").forEach(mesaDiv => {

      // 🔥 FORMA ROBUSTA DE OBTENER EL NÚMERO
      let num = null;

      // 1️⃣ dataset (si existe)
      if (mesaDiv.dataset?.numeroMesa) {
        num = mesaDiv.dataset.numeroMesa;
      }

      // 2️⃣ input
      if (!num) {
        const input = mesaDiv.querySelector(".mesa-header input");
        if (input && input.value) num = input.value.trim();
      }

      // 3️⃣ texto visible (fallback final)
      if (!num) {
        const h2 = mesaDiv.querySelector(".mesa-header h2");
        if (h2) {
          const match = h2.textContent.match(/\d+/);
          if (match) num = match[0];
        }
      }

      // ✅ MATCH FINAL
      if (num && String(num) === String(numeroMesa)) {
        console.log("🗑️ Eliminando mesa del celular:", numeroMesa);
        mesaDiv.remove();
      }
    });
  });
}

// =====================================================
// 🔌 SOCKET GLOBAL (WEB ONLY)
// =====================================================
// El socket se crea exclusivamente en index.html.
// Acá solo verificamos su disponibilidad.

if (!window.electronAPI && !window.socket && !window.__SOCKET_WARNED_FUNCIONES__) {
  console.warn("⚠️ Socket.IO aún no disponible (esperando index.html)");
  window.__SOCKET_WARNED_FUNCIONES__ = true;
}


//mensaje pedido listo 
function mostrarMensajePedidoListo(mesa) {
  const div = document.getElementById("mensaje-pedido-listo");
  const texto = document.getElementById("mensaje-pedido-listo-texto");
  const btnOK = document.getElementById("mensaje-pedido-listo-ok");

  if (!div || !texto || !btnOK) {
    console.warn("⚠️ Cartel PEDIDO LISTO no encontrado");
    return;
  }

  texto.textContent = `✅ PEDIDO LISTO — MESA ${mesa}`;
  div.style.display = "flex";

  btnOK.onclick = () => {
    div.style.display = "none";
  };
}
if (window.electronAPI && window.electronAPI.onPedidoListo) {
  window.electronAPI.onPedidoListo((mesa) => {
    console.log("🖥️ Pedido listo recibido (Electron):", mesa);
    mostrarMensajePedidoListo(mesa);
  });
}
function iniciarPedidoListoWeb() {
  if (typeof socket === "undefined") {
    return setTimeout(iniciarPedidoListoWeb, 200);
  }

  console.log("🌐 Pedido listo listener activo (Web)");

  socket.on("pedido-listo-mesa", (mesa) => {
    console.log("🌐 Pedido listo recibido (Web):", mesa);
    mostrarMensajePedidoListo(mesa);
  });
}

iniciarPedidoListoWeb();
*/