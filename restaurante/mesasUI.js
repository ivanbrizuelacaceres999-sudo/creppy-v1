// 🔢 CONTADOR GLOBAL DE PEDIDOS (NO depende de mesa)
let contadorPedidosGlobal = 0;  // =====================================================
  // 🧩 MESAS UI — GRID FIRST + MI-SELECT + PEDIDOS PRO (FULL)
  // Ahora: PRODUCTOS desde MongoDB (Electron) o Socket (Web)
  // =====================================================
window.__tiemposEnvioMesas = window.__tiemposEnvioMesas || {}; // { [numeroMesa]: timestamp }
  console.log("🧩 mesasUI.js cargado");
// ===============================
// 🏷️ DESCUENTO GLOBAL MESA
// ===============================
let descuentoActivo = false;
const PORC_DESCUENTO = 0.153846; 
  function LOG(...a) {
    console.log("🧪 MESAS:", ...a);
  }

  // =====================================================
  // 🔧 ESTADO GLOBAL (mesa actual / pedidos actuales)
  // =====================================================
  const MesasState = {
    mesaActual: null,
    pedidos: [], // {id, cant, producto, agregados[], precioUnit, total, estado}
    pagos:[]

  };
  function entrarModuloMesas() {
  MesasState.mesaActual = null;

  setVisibilidad("mesas", false);
  setVisibilidad("grid-mesas", true);

  crearGridMesas();
}

window.entrarModuloMesas = entrarModuloMesas;

  // =====================================================
  // ⏳ ESPERAR PRODUCTOS (Mongo/Socket) + agregados
  // - NO se cuelga si hay 0 productos
  // =====================================================
  function esperarDatos() {
    return new Promise((resolve) => {
      const i = setInterval(() => {
        const okProductos = Array.isArray(window.productosVenta);
        const okAgregados = Array.isArray(window.agregados?.todos);

        if (okProductos && okAgregados) {
          clearInterval(i);
          resolve();
        }
      }, 50);
    });
  }
 function normalizarPedidoDesdeMongo(p) {
  const producto = p.producto || p.consumicion || "";

  // 🔧 precio unitario: prioriza modelo nuevo, fallback a viejo
  let precioUnit = Number(p.precioUnit);

  if (!precioUnit || isNaN(precioUnit)) {
    // compatibilidad con modelos viejos
    precioUnit = Number(p.precioVenta ?? p.precio ?? 0);
  }

  // 🔧 cantidades: modelo nuevo o viejo
  let total = 0;
  let enviadas = 0;

  if (p.cantidades && p.cantidades.total != null) {
    total = Number(p.cantidades.total || 0);
    enviadas = Number(p.cantidades.enviadas || 0);
  } else {
    total = Number(p.cant || 0);
    enviadas =
      p.estado === "Entregado" || p.estado === "Cocina"
        ? Number(p.cant || 0)
        : 0;
  }

  return {
    id: p.id || uid(),
    producto,
    agregados: Array.isArray(p.agregados) ? p.agregados : [],
    precioUnit,
    cantidades: {
      total,
      enviadas
    },
    estado: p.estado || ""
  };
}


  // =====================================================
  // 💰 HELPERS
  // =====================================================
  function formatearGs(n) {
    const num = Math.max(0, Number(n) || 0);
    return "Gs " + num.toLocaleString("es-PY");
  }
  // =====================================================
  // 🔄 ACTUALIZAR ESTADO VISUAL DE UN PEDIDO
  // =====================================================
  function actualizarEstadoPedidoUI(pedido) {
    const tr = document.querySelector(
      `#lista-pedidos tr[data-id="${pedido.id}"]`
    );
    if (!tr) return;

    const btnEstado = tr.querySelector(".btn-estado-pedido");
    if (!btnEstado) return;

    btnEstado.textContent = pedido.estado;

    btnEstado.classList.toggle("entregado", pedido.estado === "Entregado");
    btnEstado.classList.toggle("cocina", pedido.estado === "Cocina");
  }

  function uid() {
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  }

  /**
   * Busca precio unitario del producto en productosVenta (Mongo/Socket)
   * productosVenta: [{nombre, precio}]
   */
  function obtenerPrecioUnitario(nombreProducto) {
    if (!Array.isArray(window.productosVenta)) return 0;

    const prod = window.productosVenta.find((p) => p?.nombre === nombreProducto);
    return Number(prod?.precio || 0) || 0;
  }
  function obtenerPrecioAgregado(nombre) {
    if (!Array.isArray(window.productosVenta)) return 0;
    const a = window.productosVenta.find(p => p.nombre === nombre);
    return Number(a?.precio || 0) || 0;
  }
  // =====================================================
  // 🧠 MERGE DE PEDIDOS (mismo producto + mismos agregados)
  // =====================================================

  // normaliza agregados para comparar (ordenado, sin vacíos)
  function normalizarAgregados(arr) {
    return (Array.isArray(arr) ? arr : [])
      .map(a => String(a || "").trim())
      .filter(Boolean)
      .sort((a,b) => a.localeCompare(b));
  }

  function clavePedido(producto, agregados) {
    const p = String(producto || "").trim();
    const ag = normalizarAgregados(agregados).join("|");
    return `${p}__${ag}`;
  }

  // =====================================================
  // 🧮 TOTALES
  // =====================================================
  // =====================================================
// 🏷️ APLICAR DESCUENTO 10% A LA MESA ACTUAL
// =====================================================
function abrirDescuentoMesa() {
  if (!MesasState.mesaActual) return;

  // Activamos descuento
  descuentoActivo = true;

  // Recalcular total con descuento aplicado
  recalcularTotalMesaDesdeState();

  console.log("🏷️ Descuento 10% aplicado a la mesa");
}
// =====================================================
// 🧮 TOTALES (con soporte de descuento)
// =====================================================
// =====================================================
// 🧮 TOTALES (con descuento + redondeo correcto)
// =====================================================
function recalcularTotalMesaDesdeState() {
  let totalBase = 0;

  for (const p of MesasState.pedidos) {
    const cantidad = Number(p.cantidades?.total || 0);
    const precio = Number(p.precioUnit || 0);

    totalBase += cantidad * precio;
  }

  let totalFinal = totalBase;

  // 🏷️ aplicar descuento si está activo
  if (descuentoActivo) {
    const descuento = totalBase * PORC_DESCUENTO;
    totalFinal = totalBase - descuento;
  }

  // 🔥 REDONDEO FINAL (evita 11.000,002 etc)
  totalFinal = Math.round(totalFinal);

  const t1 = document.getElementById("total-mesa");
  const t2 = document.getElementById("total-mesa-header");

  if (t1) t1.textContent = formatearGs(totalFinal);
  if (t2) t2.textContent = formatearGs(totalFinal);
}



  // =====================================================
  // 🟣 MI SELECT SIMPLE (base, para agregados)
  // =====================================================
  function crearMiSelectSimple(container, opciones, placeholder) {
    const wrap = document.createElement("div");
    wrap.className = "mi-select";
    wrap.value = "";

    const input = document.createElement("input");
    input.className = "mi-select-display";
    input.placeholder = placeholder;

    const ul = document.createElement("ul");
    ul.className = "mi-select-options";
    ul.style.display = "none";

    (opciones || []).forEach((op) => {
      const li = document.createElement("li");
      li.textContent = op;

      li.onclick = (e) => {
        e.stopPropagation();
        wrap.value = op;
        input.value = op;
        ul.style.display = "none";
        wrap.dispatchEvent(new Event("change"));
      };

      ul.appendChild(li);
    });

    input.onclick = (e) => {
      e.stopPropagation();
      ul.style.display = "block";
    };

    input.oninput = () => {
      const f = (input.value || "").toLowerCase();
      ul.querySelectorAll("li").forEach((li) => {
        li.style.display = li.textContent.toLowerCase().includes(f) ? "block" : "none";
      });
      ul.style.display = "block";
    };

    document.addEventListener("click", () => {
      ul.style.display = "none";
    });

    wrap.appendChild(input);
    wrap.appendChild(ul);
    container.appendChild(wrap);
    return wrap;
  }

  // =====================================================
  // 🟣 MI SELECT ACORDEÓN + BUSCADOR (panel + submenus)
  // =====================================================
  function crearMiSelectAcordeon(container, grupos, placeholder) {
    const wrap = document.createElement("div");
    wrap.className = "mi-select";
    wrap.value = "";

    const input = document.createElement("input");
    input.className = "mi-select-display";
    input.placeholder = placeholder;
    input.readOnly = false;

    const panel = document.createElement("div");
    panel.className = "mi-select-panel";
    panel.style.display = "none";

    const subs = []; // { head, ul, itemsLis, icon }

    const cerrarSubmenus = () => {
      subs.forEach((s) => (s.ul.style.display = "none"));
      subs.forEach((s) => {
        if (s.icon) s.icon.textContent = "▶";
      });
    };

    const mostrarTodosLosGrupos = () => {
      subs.forEach((s) => {
        s.head.style.display = "block";
        s.itemsLis.forEach((li) => (li.style.display = "block"));
        s.ul.style.display = "none";
        if (s.icon) s.icon.textContent = "▶";
      });
    };

    const cerrarTodo = () => {
      panel.style.display = "none";
      cerrarSubmenus();
      input.value = wrap.value || "";
    };

    (grupos || []).forEach((g) => {
      const head = document.createElement("div");
      head.className = "mi-select-sub";
      head.textContent = g?.sub || "";

      const icon = document.createElement("span");
      icon.textContent = "▶";
      icon.style.float = "right";
      icon.style.fontSize = "12px";
      head.appendChild(icon);

      const ul = document.createElement("ul");
      ul.style.display = "none";

      const itemsLis = [];

      (g.items || []).forEach((it) => {
        const li = document.createElement("li");
        li.textContent = it?.nombre || "";
        itemsLis.push(li);

        li.addEventListener("click", (e) => {
          e.stopPropagation();
          wrap.value = li.textContent;
          input.value = li.textContent;
          cerrarTodo();
          wrap.dispatchEvent(new Event("change"));
        });

        ul.appendChild(li);
      });

      head.addEventListener("click", (e) => {
        e.stopPropagation();
        const abierto = ul.style.display === "block";

        cerrarSubmenus();
        ul.style.display = abierto ? "none" : "block";
        icon.textContent = abierto ? "▶" : "▼";
      });

      subs.push({ head, ul, itemsLis, icon });
      panel.appendChild(head);
      panel.appendChild(ul);
    });

    function abrirPanel() {
      panel.style.display = "block";
      if (!input.value || input.value === wrap.value) cerrarSubmenus();
    }

    input.addEventListener("click", (e) => {
      e.stopPropagation();
      if (panel.style.display === "block") cerrarTodo();
      else abrirPanel();
    });

    panel.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    input.addEventListener("input", () => {
      const f = input.value.trim().toLowerCase();
      panel.style.display = "block";

      if (!f) {
        mostrarTodosLosGrupos();
        return;
      }

      subs.forEach((s) => {
        let algunVisible = false;

        s.itemsLis.forEach((li) => {
          const ok = (li.textContent || "").toLowerCase().includes(f);
          li.style.display = ok ? "block" : "none";
          if (ok) algunVisible = true;
        });

        s.head.style.display = algunVisible ? "block" : "none";
        s.ul.style.display = algunVisible ? "block" : "none";
        if (s.icon) s.icon.textContent = algunVisible ? "▼" : "▶";
      });
    });

    document.addEventListener("click", () => {
      if (panel.style.display === "block") cerrarTodo();
    });

    wrap.appendChild(input);
    wrap.appendChild(panel);
    container.appendChild(wrap);
    return wrap;
  }

  // =====================================================
  // 📦 AGREGADOS DINÁMICOS
  // =====================================================
  function opcionesAgregadosNormalizadas() {
    return (window.agregados?.todos || [])
      .map((a) => (typeof a === "string" ? a : a?.nombre))
      .filter(Boolean);
  }

  function actualizarInputsAgregados(inputCantidad, opciones) {
    const tr = inputCantidad.closest("tr");
    if (!tr) return;

    let cont = tr.querySelector(".agregados-dinamicos");
    if (!cont) {
      cont = document.createElement("div");
      cont.className = "agregados-dinamicos";
      const tds = tr.querySelectorAll("td");
      if (tds[3]) tds[3].appendChild(cont);
      else tr.appendChild(cont);
    }

    const cantidad = Math.max(0, parseInt(inputCantidad.value || "0", 10));
    cont.innerHTML = "";

    for (let i = 1; i <= cantidad; i++) {
      const fila = document.createElement("div");
      fila.className = "agregado-item-row";

      crearMiSelectSimple(fila, opciones, `Agregado ${i}`);
      cont.appendChild(fila);
    }
  }

  function engancharCantidadAgregados(tr) {
    const inputCantAg = tr.querySelector(".cantidad-agregados");
    if (!inputCantAg) return;

    const opciones = opcionesAgregadosNormalizadas();

    inputCantAg.addEventListener("input", () => {
      actualizarInputsAgregados(inputCantAg, opciones);
    });

    actualizarInputsAgregados(inputCantAg, opciones);
  }

  // =====================================================
  // 🧾 FORMULARIO (fila de carga)
  // =====================================================
  function reconstruirFormulario() {
    const tbody = document.getElementById("ordenes-mesa");
    if (!tbody) return;

    tbody.innerHTML = "";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>
        <input type="number" class="cantidad-consumision" value="1" min="1">
      </td>

      <td class="td-cons"></td>

      <td class="solo-electron">
        <input type="number" class="cantidad-agregados" value="0" min="0">
      </td>

      <td class="solo-electron">
        <div class="agregados-dinamicos"></div>
      </td>
    `;

    // 🔹 CONSUMISIÓN (todos los submenús)
    crearMiSelectAcordeon(
      tr.querySelector(".td-cons"),
      window.productosVentaSubmenus || [],
      "Seleccionar consumisión"
    );

    // 🔹 AGREGADOS (MISMA memoria, solo grupo "Agregados")
    const inputCantAg = tr.querySelector(".cantidad-agregados");
    const contAg = tr.querySelector(".agregados-dinamicos");

    inputCantAg.addEventListener("input", () => {
      const cantidad = Math.max(0, parseInt(inputCantAg.value || "0", 10));
      contAg.innerHTML = "";

      const grupoAgregados = (window.productosVentaSubmenus || [])
        .find(g => g.sub === "Agregados");

      const dataAgregados = grupoAgregados
        ? [{ sub: "Agregados", items: grupoAgregados.items }]
        : [];

      for (let i = 1; i <= cantidad; i++) {
        const fila = document.createElement("div");
        fila.className = "agregado-item-row";

        crearMiSelectAcordeon(
          fila,
          dataAgregados,
          `Agregado ${i}`
        );

        contAg.appendChild(fila);
      }
    });

    tbody.appendChild(tr);
  }


  function resetFormulario() {
    reconstruirFormulario();
  }

  // =====================================================
  // 🧾 PEDIDOS (tabla)
  // =====================================================
  function limpiarTablaPedidos() {
    const tbody = document.getElementById("lista-pedidos");
    if (tbody) tbody.innerHTML = "";
    MesasState.pedidos = [];
    recalcularTotalMesaDesdeState();
  }

function crearFilaPedidoDOM(pedido) {
  const tr = document.createElement("tr");
  tr.dataset.id = pedido.id;

  const total = Number(pedido.cantidades?.total || 0);
  const enviadas = Number(pedido.cantidades?.enviadas || 0);

  // ✅ Estado visual: enviado por defecto
  let textoEstado = `Enviado ${enviadas}/${total}`;

  // ✅ SOLO mostrar "Entregado/Listo" si el estado real lo dice
  const estadoReal = String(pedido.estado || "").toLowerCase();
  if (estadoReal === "entregado" || estadoReal === "listo") {
    textoEstado = `Entregado ${enviadas}/${total}`;
  }

  tr.innerHTML = `
    <td class="p-cant">${total}</td>
    <td class="p-nombre">${pedido.producto}</td>
    <td class="p-agr">${pedido.agregados?.length ? pedido.agregados.join(", ") : "-"}</td>
    <td class="p-unit">${formatearGs(pedido.precioUnit)}</td>
    <td class="p-total">${formatearGs(pedido.precioUnit * total)}</td>

    <td>
      <span class="p-estado">${textoEstado}</span>
    </td>

    <td class="admin">
      <button class="btn-eliminar-pedido" type="button">✖</button>
    </td>
  `;

  const btnDel = tr.querySelector(".btn-eliminar-pedido");
  if (btnDel) {
    btnDel.addEventListener("click", async (e) => {
      e.stopPropagation();

      const mesa = MesasState.mesaActual;
      if (!mesa) return;

      // ✅ YA NO BLOQUEA POR ENVIADAS
      window.__bloqueandoRefresh = true;

      MesasState.pedidos = MesasState.pedidos.filter(p => p.id !== pedido.id);
      tr.remove();
      recalcularTotalMesaDesdeState();

      const payload = {
        numero: mesa,
        filas: MesasState.pedidos,
        usuario: window.currentUser || ""
      };

      try {
        if (window.electronAPI?.guardarMesaActiva) {
          await window.electronAPI.guardarMesaActiva(payload);
        } else if (window.socket) {
          window.socket.emit("guardar-mesa-activa", payload);
        }
      } catch (err) {
        console.error("❌ Error guardando mesa tras eliminar", err);
        alert("Error guardando cambios");
      }

      setTimeout(() => (window.__bloqueandoRefresh = false), 600);
    });
  }

  return tr;
}





  function agregarPedidoATabla(pedidoNuevo) {
    const tbody = document.getElementById("lista-pedidos");
    if (!tbody) return;

    const keyNueva = clavePedido(pedidoNuevo.producto, pedidoNuevo.agregados);

    const existente = MesasState.pedidos.find(p =>
      clavePedido(p.producto, p.agregados) === keyNueva
    );

    // =====================================================
    // 🔁 MERGE: sumar SOLO total (no tocar enviadas)
    // =====================================================
    if (existente) {
      existente.cantidades.total += pedidoNuevo.cantidades.total;

      const tr = tbody.querySelector(`tr[data-id="${existente.id}"]`);
      if (tr) {
        tr.querySelector(".p-cant").textContent =
          existente.cantidades.total;

        tr.querySelector(".p-estado").textContent =
          `Enviado ${existente.cantidades.enviadas}/${existente.cantidades.total}`;
      }

      recalcularTotalMesaDesdeState();
      return;
    }

    // =====================================================
    // ➕ NUEVO PEDIDO
    // =====================================================
    MesasState.pedidos.push(pedidoNuevo);
    const tr = crearFilaPedidoDOM(pedidoNuevo);
    tbody.appendChild(tr);

    recalcularTotalMesaDesdeState();
  }



  // =====================================================
  // ➕ AGREGAR ORDEN (desde formulario a pedidos)
  // =====================================================
  function leerConsumisionSeleccionada(trForm) {
    const sel = trForm.querySelector(".td-cons .mi-select");
    return sel?.value || "";
  }

  function leerAgregadosSeleccionados(trForm) {
    const agregados = [];
    trForm.querySelectorAll(".agregados-dinamicos .mi-select").forEach((sel) => {
      const v = sel.value || "";
      if (v) agregados.push(v);
    });
    return agregados;
  }
async function agregarFilaMesaActual() {
  const trForm = document.querySelector("#ordenes-mesa tr");
  if (!trForm) return;

  const cant = Math.max(
    1,
    parseInt(
      trForm.querySelector(".cantidad-consumision")?.value || "1",
      10
    )
  );

  const producto = leerConsumisionSeleccionada(trForm);
  if (!producto) {
    // ❌ ALERT ELIMINADO A PROPÓSITO
    // simplemente no hace nada
    return;
  }

  const agregados = leerAgregadosSeleccionados(trForm);

  const precioBase = obtenerPrecioUnitario(producto);

  // ➕ sumar precios de agregados
  let totalAgregados = 0;
  agregados.forEach(a => {
    totalAgregados += obtenerPrecioAgregado(a);
  });

  const precioUnit = precioBase + totalAgregados;

  // =====================================================
  // 📦 PEDIDO — MODELO NUEVO (CORRECTO)
  // =====================================================
  const pedido = {
    id: uid(),
    producto,
    agregados,
    precioUnit,
    cantidades: {
      total: cant,
      enviadas: 0
    }
  };

  // ➕ UI + STATE (merge incluido)
  agregarPedidoATabla(pedido);

  // 💾 persistencia (mesa activa)
  const payload = {
    numero: MesasState.mesaActual,
    filas: MesasState.pedidos,
    usuario: window.currentUser || ""
  };

  // 🖥️ Electron
  if (window.electronAPI?.guardarMesaActiva) {
    try {
      await window.electronAPI.guardarMesaActiva(payload);
    } catch (e) {
      console.error("❌ Error guardando mesa (Electron)", e);
    }
  }

  // 🌐 Web
  else if (window.socket) {
    window.socket.emit("guardar-mesa-activa", payload);
  }

  resetFormulario();
}







  // =====================================================
  // 🖨️ IMPRIMIR / 📤 ENVIAR AL CIERRE (ADMIN)
  // =====================================================

// =====================================================
// 📤 ENVIAR MESA AL CIERRE (con reset descuento)
// =====================================================


  // =====================================================
async function crearGridMesas() {
  const cont = document.getElementById("grid-mesas-container");
  if (!cont) return;

  cont.innerHTML = "";

  const MESAS_VIP = {
    18: "Santi",
    19: "Invitado 1",
    20: "Invitado 2"
  };

  // 🟤 Patio: 21..40
  const MESAS_PATIO = Array.from({ length: 20 }, (_, i) => 21 + i);

  let mesas = [];

  // =========================
  // 🖥️ ELECTRON
  // =========================
  if (window.electronAPI?.obtenerMesas) {
    mesas = await window.electronAPI.obtenerMesas();
  }

  // =========================
  // 🌐 WEB
  // =========================
  else if (window.socket) {
    mesas = await new Promise(resolve => {
      window.socket.once("mesas-sync", data =>
        resolve(Array.isArray(data) ? data : [])
      );
      window.socket.emit("pedir-mesas");
    });
  }

  // =========================
  // 🔧 Normalizar a 40 mesas
  // =========================
  const mapa = new Map();
  (mesas || []).forEach(m => {
    mapa.set(Number(m.numero), m);
  });

  const mesasNormalizadas = [];
  for (let i = 1; i <= 40; i++) {
    if (mapa.has(i)) {
      mesasNormalizadas.push(mapa.get(i));
    } else {
      mesasNormalizadas.push({
        numero: i,
        filas: [],
        pagos: [],
        usuario: "",
        estado: "cerrada"
      });
    }
  }

  mesasNormalizadas.forEach(m => {
    const btn = document.createElement("button");
    btn.className = "mesa-cuadro";
    btn.dataset.numero = m.numero;

    const vip = MESAS_VIP[m.numero];
    const esPatio = MESAS_PATIO.includes(Number(m.numero));

    btn.textContent = vip
      ? `VIP ${m.numero} · ${vip}`
      : esPatio
        ? `Patio ${m.numero}`
        : `Mesa ${m.numero}`;

    const pedidos = Array.isArray(m.filas) ? m.filas : [];

    let hayPedidos = false;
    let hayEnviados = false;
    let hayPedidoListo = false;

    pedidos.forEach(p => {
      const total = Number(p.cantidades?.total || 0);
      const enviados = Number(p.cantidades?.enviadas || 0);
      const estadoReal = String(p.estado || "").toLowerCase();

      if (total > 0) hayPedidos = true;

      // 🟡 Enviado (amarillo)
      if (enviados > 0 && estadoReal !== "entregado" && estadoReal !== "listo") {
        hayEnviados = true;
      }

      // 🟢 Listo (verde)
      if (estadoReal === "entregado" || estadoReal === "listo") {
        hayPedidoListo = true;
      }
    });

    // =========================
    // ⏱️ DEMORA +17 MIN (frontend)
    // =========================
    const numMesa = Number(m.numero);
    let demorada = false;
    const t0 = window.__tiemposEnvioMesas?.[numMesa];

    if (t0) {
      const minutos = (Date.now() - Number(t0)) / 60000;
      if (minutos >= 17) demorada = true;
    }

    // =========================
    // 🎨 COLORES (prioridad)
    // =========================
    if (hayPedidos) {
      if (hayPedidoListo) {
        btn.style.background = "#5cb85c"; // 🟢 verde
        btn.style.color = "#fff";
      } else if (demorada) {
        btn.style.background = "#d9534f"; // 🔴 rojo
        btn.style.color = "#fff";
      } else if (hayEnviados) {
        btn.style.background = "#ffd966"; // 🟡 amarillo
        btn.style.color = "#000";
      } else {
        btn.style.background = "#b497ff"; // 🟣 lila
        btn.style.color = "#fff";
      }
    } else if (esPatio) {
      btn.style.background = "#a67c52"; // 🟤 patio vacío
      btn.style.color = "#fff";
    }

    // 🟤 marcar patio siempre
    if (esPatio) {
      btn.style.border = "3px solid #6b3f1d";
    }

    btn.onclick = () => abrirMesa(m.numero);
    cont.appendChild(btn);
  });

  console.log("🧪 MESAS: grid renderizado (40 mesas: salón + patio)");
}




// =====================================================
// 🔔 REFRESH AUTOMÁTICO DESDE MAIN (COCINA → MESAS)
// =====================================================



  // =====================================================
  // 🔁 NAVEGACIÓN (abrir / volver)
  // =====================================================
  function setVisibilidad(seccionId, visible) {
    const el = document.getElementById(seccionId);
    if (el) el.style.display = visible ? "block" : "none";
  }
  //
  async function abrirMesa(numero) {
    MesasState.mesaActual = numero;
    window.mesaActual = numero;

    // mostrar vista mesa / ocultar grid
    setVisibilidad("grid-mesas", false);
    setVisibilidad("mesas", true);

    document.querySelectorAll(".mesa-numero-texto").forEach(el => {
      el.textContent = String(numero);
    });

    // 🔥 FIX CLAVE: limpiar TODO antes de reconstruir
    limpiarTablaPedidos();
    MesasState.pagos = [];

    let mesas = [];

    // =========================
    // 🖥️ ELECTRON
    // =========================
    if (window.electronAPI && typeof window.electronAPI.obtenerMesas === "function") {
      try {
        mesas = await window.electronAPI.obtenerMesas();
      } catch (e) {
        console.error("❌ Error obtenerMesas en abrirMesa", e);
        resetFormulario();
        return;
      }
    }

    // =========================
    // 🌐 WEB
    // =========================
    else if (window.socket) {
      mesas = await new Promise((resolve) => {
        let done = false;

        window.socket.once("mesas-sync", (data) => {
          if (done) return;
          done = true;
          resolve(Array.isArray(data) ? data : []);
        });

        window.socket.emit("pedir-mesas");

        setTimeout(() => {
          if (!done) resolve([]);
        }, 2000);
      });
    }

    if (!Array.isArray(mesas)) {
      resetFormulario();
      return;
    }

    // buscar mesa actual
    const mesa = mesas.find(m => String(m.numero) === String(numero));
    if (!mesa) {
      resetFormulario();
      return;
    }

    // =========================
    // 🧠 RECONSTRUIR PEDIDOS (YA LIMPIO)
    // =========================
    const filas = mesa.filas || mesa.items || [];

    filas.forEach(p => {
      const pedidoNormalizado = normalizarPedidoDesdeMongo(p);
      agregarPedidoATabla(pedidoNormalizado);
    });

    // =========================
    // 💳 PAGOS
    // =========================
    MesasState.pagos = Array.isArray(mesa.pagos) ? mesa.pagos : [];
    renderPagosMesa();

    recalcularTotalMesaDesdeState();
    resetFormulario();
  }

// abrir mesa
async function refrescarMesaAbierta(numero) {
  if (window.__bloqueandoRefresh) return;
  let mesas = [];

  // =========================
  // 🖥️ ELECTRON
  // =========================
  if (window.electronAPI?.obtenerMesas) {
    try {
      mesas = await window.electronAPI.obtenerMesas();
    } catch (e) {
      console.error("❌ Error obtenerMesas (refresh)", e);
      return;
    }
  }

  // =========================
  // 🌐 WEB (Socket)
  // =========================
  else if (window.socket) {
    mesas = await new Promise((resolve) => {
      let done = false;

      window.socket.once("mesas-sync", (data) => {
        if (done) return;
        done = true;
        resolve(Array.isArray(data) ? data : []);
      });

      window.socket.emit("pedir-mesas");

      setTimeout(() => {
        if (!done) resolve([]);
      }, 1500);
    });
  }

  if (!Array.isArray(mesas)) return;

  const mesa = mesas.find(m => String(m.numero) === String(numero));
  if (!mesa) return;

  const filasBackend = mesa.filas || mesa.items || [];
  const filasNormalizadas = filasBackend.map(p => normalizarPedidoDesdeMongo(p));

  // =====================================================
  // 🛑 FIX CLAVE: si es exactamente igual al state actual, no hacer nada
  // =====================================================
  const actual = JSON.stringify(MesasState.pedidos);
  const nuevo  = JSON.stringify(filasNormalizadas);

  if (actual === nuevo) {
    // Nada cambió → no reconstruir DOM
    return;
  }

  // =====================================================
  // 🔁 SOLO SI CAMBIÓ → actualizar state + DOM
  // =====================================================
  MesasState.pedidos = filasNormalizadas;

  const tbody = document.getElementById("lista-pedidos");
  if (!tbody) return;

  tbody.innerHTML = "";

  filasNormalizadas.forEach(pedido => {
    const tr = crearFilaPedidoDOM(pedido);
    tbody.appendChild(tr);
  });

  recalcularTotalMesaDesdeState();
}





  function volverAlGridMesas() {
    // ⚠️ NO borrar pedidos
    // ⚠️ NO resetear MesasState.pedidos

    setVisibilidad("mesas", false);
    setVisibilidad("grid-mesas", true);

    // solo limpiamos referencia visual
    MesasState.mesaActual = null;
    window.mesaActual = null;

    // refrescamos grid (estado de mesas)
    crearGridMesas();
  }

function guardarNotaTemporal() {
  const input = document.getElementById("nota-temporal-input");
  if (!input) return;

  // Guardamos el valor actual en el estado global
  MesasState.notaTemporal = input.value.trim();
  
  // Feedback visual rápido de guardado
  input.style.borderColor = "#28a745";
  setTimeout(() => { input.style.borderColor = "#decba1"; }, 1000);
  
  console.log("📝 Nota guardada para la próxima impresión:", MesasState.notaTemporal);
}
  // =====================================================
  // 🔌 CARGAR PRODUCTOS (Electron / Web)
  // =====================================================
  async function cargarProductosVenta() {
    // ✅ Electron
    if (window.electronAPI?.listarProductosVenta) {
      try {
        const prods = await window.electronAPI.listarProductosVenta();
        window.productosVenta = Array.isArray(prods) ? prods : [];
        return window.productosVenta;
      } catch (e) {
        console.error("❌ listarProductosVenta falló:", e);
        window.productosVenta = [];
        return window.productosVenta;
      }
    }

    // 🌐 Web (Socket)
    if (window.socket) {
      return await new Promise((resolve) => {
        let done = false;

        const onSync = (prods) => {
          if (done) return;
          done = true;
          window.productosVenta = Array.isArray(prods) ? prods : [];
          resolve(window.productosVenta);
        };

        window.socket.once("productos-venta-sync", onSync);
        window.socket.emit("pedir-productos-venta");

        // timeout de seguridad
        setTimeout(() => {
          if (done) return;
          done = true;
          window.productosVenta = [];
          resolve(window.productosVenta);
        }, 2500);
      });
    }

    // fallback
    window.productosVenta = [];
    return window.productosVenta;
  }
function construirSubmenusProductosVenta() {
  const grupos = {};
  
  // 1. Validar que tengamos datos
  const productos = window.productosVenta || [];
  
  if (!Array.isArray(productos) || productos.length === 0) {
    console.warn("⚠️ [SUBMENÚS]: Sin productos para procesar.");
    window.productosVentaSubmenus = [];
    return;
  }

  // 2. Agrupar por categoría (Universal para Mongo y Local)
  productos.forEach(p => {
    const categoria = (p.categoria || "Otros").trim();
    if (!grupos[categoria]) grupos[categoria] = [];
    grupos[categoria].push(p);
  });

  // 3. Formatear para el componente MiSelectAcordeon
  window.productosVentaSubmenus = Object.entries(grupos)
    .filter(([sub, items]) => items.length > 0)
    .map(([sub, items]) => ({
      sub: sub,
      items: items
    }));

  console.log("📦 Submenús reconstruidos:", window.productosVentaSubmenus);

  // 4. 🔥 REFRESH DE UI (Clave para WEB)
  // Si los productos cargan después de que abriste la mesa, 
  // redibujamos el formulario para que el select no aparezca vacío.
  if (MesasState.mesaActual) {
    if (typeof resetFormulario === "function") {
      resetFormulario();
    }
  }
}



// =====================================================
// 🚀 INIT — SIEMPRE GRID (no auto abrir)
// =====================================================
document.addEventListener("DOMContentLoaded", async () => {
  await cargarProductosVenta();
  construirSubmenusProductosVenta();

  await esperarDatos();

  setVisibilidad("mesas", false);
  setVisibilidad("grid-mesas", true);

  crearGridMesas();

  window.imprimirMesaActual = imprimirMesaActual;
  window.enviarMesaActual = enviarMesaActual;

  LOG("INIT OK (productos desde Mongo/Socket)");
});

// =====================================================
// 🔔 REGISTRAR LISTENERS DE SINCRONIZACIÓN
// =====================================================
// =====================================================
// 🔔 REGISTRAR LISTENERS DE SINCRONIZACIÓN
// =====================================================
document.addEventListener("DOMContentLoaded", () => {
  let refreshTimer = null;

  function gridVisible() {
    const el = document.getElementById("grid-mesas");
    return el && el.style.display === "block";
  }

  function mesaVisible() {
    const el = document.getElementById("mesas");
    return el && el.style.display === "block";
  }

  // 🖥️ Electron → evento IPC real (mesas cambiadas)
  if (window.electronAPI && typeof window.electronAPI.onMesasCambiadas === "function") {
    window.electronAPI.onMesasCambiadas(() => {

      // 🔵 Si NO hay mesa abierta → estamos en el grid
      if (MesasState.mesaActual == null) {
        crearGridMesas();
        return;
      }

      // 🟣 Si hay mesa abierta → refrescar SOLO esa mesa
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refrescarMesaAbierta(MesasState.mesaActual);
      }, 300);

    });
  }

  // 🌐 Web → evento REAL del backend
  if (window.socket) {
    window.socket.on("mesas-cambiadas", () => {

      if (MesasState.mesaActual == null) {
        crearGridMesas();
        return;
      }

      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refrescarMesaAbierta(MesasState.mesaActual);
      }, 300);

    });
  }

  // =====================================================
  // 📦 PRODUCTOS — REFRESH EN CALIENTE
  // =====================================================

  // 🖥️ Electron
  if (window.electronAPI && typeof window.electronAPI.onProductosCambiados === "function") {
    window.electronAPI.onProductosCambiados(() => {
      console.log("📦 productos-cambiados (Electron) → recargando productos");

      cargarProductosVenta()
        .then(() => {
          construirSubmenusProductosVenta();

          const mesasEl = document.getElementById("mesas");
          if (mesasEl && mesasEl.style.display === "block") {
            resetFormulario();
          }
        })
        .catch(err => console.error("❌ Error recargando productos (Electron):", err));
    });
  }

  // 🌐 Web (Socket)
  if (window.socket) {
    window.socket.on("productos-cambiados", () => {
      console.log("📦 productos-cambiados (Web) → recargando productos");

      cargarProductosVenta()
        .then(() => {
          construirSubmenusProductosVenta();

          const mesasEl = document.getElementById("mesas");
          if (mesasEl && mesasEl.style.display === "block") {
            resetFormulario();
          }
        })
        .catch(err => console.error("❌ Error recargando productos (Web):", err));
    });
  }

  // =====================================================
// 🖨️ ELECTRON — ESCUCHAR IMPRESIÓN DESDE WEB (CORREGIDO)
// =====================================================
if (window.electronAPI && typeof window.electronAPI.onImprimirPedidoDesdeWeb === "function") {
  window.electronAPI.onImprimirPedidoDesdeWeb(async (mesa) => {
    try {
      // 1️⃣ EXTRAEMOS LA NOTA QUE VIENE DEL SOCKET (inyectada en el backend)
      const notaDelMozo = mesa.notaTemporal || "";
      console.log("📡 Pedido WEB recibido. Mesa:", mesa.numero, "| Nota:", notaDelMozo);

      // 2️⃣ PASAMOS LA NOTA A LA FUNCIÓN (ESTO FALTABA)
      const html = generarHTMLPedidoMesa(mesa, notaDelMozo);
      
      if (!html) return;

      const resultado = await window.electronAPI.imprimirHTMLDirecto(html);
      if (!resultado || !resultado.ok) return;

      // 3️⃣ ACTUALIZAR ESTADOS
      mesa.filas.forEach(f => {
        if (
          f.cantidades &&
          Number(f.cantidades.total) > Number(f.cantidades.enviadas || 0)
        ) {
          f.cantidades.enviadas = f.cantidades.total;
          f.estado = "Enviado";
        }
      });

      // Guardar cambios en la DB
      await window.electronAPI.guardarMesaActiva({
        numero: mesa.numero,
        filas: mesa.filas,
        pagos: mesa.pagos,
        usuario: mesa.usuario || "Mozo Web"
      });

      // Refrescar el grid visual de la PC
      if (typeof crearGridMesas === "function") crearGridMesas();

    } catch (err) {
      console.error("❌ Error impresión desde web:", err);
    }
  });
}
});


async function enviarACocina() {
  const mesa = MesasState.mesaActual;
  if (!mesa) {
    alert("No hay mesa seleccionada");
    return;
  }

  // =========================
  // 🧮 calcular pendientes reales
  // 👉 SIEMPRE enviar lo que falte, aunque ya se haya enviado antes
  // =========================
  const pendientes = MesasState.pedidos
    .map(p => {
      const total = Number(p.cantidades?.total || 0);
      const enviadas = Number(p.cantidades?.enviadas || 0);
      const faltan = total - enviadas;

      if (faltan > 0) {
        return {
          pedido: p,
          cantidad: faltan
        };
      }
      return null;
    })
    .filter(Boolean);

  if (!pendientes.length) {
    alert("No hay pedidos pendientes para enviar a cocina");
    return;
  }

  // =========================
  // 📦 PAYLOAD COCINA
  // 👉 CADA ENVÍO = PEDIDO NUEVO
  // =========================
  const payload = {
    tipo: "mesa",
    referencia: String(mesa),
    items: pendientes.map(x => ({
      consumicion: x.pedido.producto,
      cantidad: x.cantidad,
      agregados: Array.isArray(x.pedido.agregados)
        ? [...x.pedido.agregados]
        : [],
      entregado: false
    }))
  };

  try {
    // =========================
    // 🖥️ ELECTRON
    // =========================
    if (window.electronAPI?.cocinaRecibirPedido) {
      console.log("🍳 Enviando a cocina:", payload);

      const r = await window.electronAPI.cocinaRecibirPedido(payload);
      if (!r?.ok) throw new Error("Cocina rechazó el pedido");
    } else {
      // =========================
      // 🌐 WEB
      // =========================
      const res = await fetch("/cocina/recibir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!res.ok) throw new Error("Cocina rechazó el pedido");
    }

    // =========================
    // 🟡 ACTUALIZAR STATE + UI
    // 👉 marcar como enviados SOLO los que acabamos de mandar
    // =========================
    pendientes.forEach(x => {
      const p = x.pedido;
      p.cantidades.enviadas =
        Number(p.cantidades.enviadas || 0) + x.cantidad;

      const tr = document.querySelector(
        `#lista-pedidos tr[data-id="${p.id}"]`
      );

      if (tr) {
        tr.querySelector(".p-estado").textContent =
          `Enviado ${p.cantidades.enviadas}/${p.cantidades.total}`;
      }
    });

    // =========================
    // 💾 GUARDAR EN Mongo (mesa activa)
    // =========================
    if (window.electronAPI?.guardarMesaActiva) {
      await window.electronAPI.guardarMesaActiva({
        numero: mesa,
        filas: MesasState.pedidos,
        usuario: window.currentUser || ""
      });
    }

    console.log("🟡 Pedido enviado a cocina (pedido nuevo creado)");

  } catch (err) {
    console.error("❌ Error enviando a cocina", err);
    alert("Error enviando a cocina");
  }
}




  // =====================================================
  // 💰 PAGOS — FORM + LISTA (UX tipo pedidos)
  // =====================================================

  function agregarMetodoPagoMesa() {
    const cont = document.querySelector(".metodo-pago-mesa");
    if (!cont) return;

    // ❌ si ya hay formulario abierto, no crear otro
    if (cont.querySelector(".pago-form")) return;

    const form = document.createElement("div");
    form.className = "pago-form admin";

    form.innerHTML = `
      <select class="input-metodo-pago admin">
        <option value="">Método de pago</option>
        <option value="efectivo">Efectivo</option>
        <option value="tarjeta_credito">Tarjeta crédito</option>
        <option value="tarjeta_debito">Tarjeta débito</option>
        <option value="transferencia">Transferencia</option>
        <option value="qr">QR</option>
      </select>

      <input
        type="number"
        class="input-monto-pago admin"
        placeholder="Monto"
        min="0"
      />

      <button type="button" class="btn-guardar-pago admin">💾</button>
      <button type="button" class="btn-cancelar-pago admin">✖</button>
    `;

    // 💾 guardar
    form.querySelector(".btn-guardar-pago").onclick = async () => {
      await guardarPagoMesa(form);
    };

    // ❌ cancelar
    form.querySelector(".btn-cancelar-pago").onclick = () => {
      form.remove();
    };

    cont.appendChild(form);
  }

  async function guardarPagoMesa(form) {
    const metodo = form.querySelector(".input-metodo-pago")?.value;
    const monto = Number(form.querySelector(".input-monto-pago")?.value || 0);

    if (!metodo) {
      console.warn("⚠️ guardarPagoMesa: método de pago vacío");
      return;
    }

    if (monto <= 0) {
      console.warn("⚠️ guardarPagoMesa: monto inválido", monto);
      return;
    }

    const pago = {
      id: uid(),
      metodo,
      monto
    };

    if (!Array.isArray(MesasState.pagos)) {
      MesasState.pagos = [];
    }

    MesasState.pagos.push(pago);

    try {
      await guardarPagosMesa();
    } catch (err) {
      console.error("❌ Error guardando pagos de mesa:", err);
      return;
    }

    // quitar formulario
    form.remove();

    // refrescar lista
    renderPagosMesa();
  }


  function renderPagosMesa() {
    const cont = document.querySelector(".metodo-pago-mesa");
    if (!cont) return;

    // borrar solo la lista (no el botón)
    cont.querySelectorAll(".pago-item").forEach(el => el.remove());

    (MesasState.pagos || []).forEach(p => {
      const fila = document.createElement("div");
      fila.className = "pago-item admin";
      fila.dataset.id = p.id;

      fila.innerHTML = `
        <span class="pago-metodo">${p.metodo}</span>
        <span class="pago-monto">${formatearGs(p.monto)}</span>
        <button type="button" class="btn-eliminar-pago admin">✖</button>
      `;

      // ❌ eliminar pago
      fila.querySelector(".btn-eliminar-pago").onclick = async () => {
        MesasState.pagos = MesasState.pagos.filter(x => x.id !== p.id);
        await guardarPagosMesa();
        renderPagosMesa();
      };

      cont.appendChild(fila);
    });
  }

  async function guardarPagosMesa() {
    const mesa = MesasState.mesaActual;
    if (!mesa) {
      console.warn("⚠️ guardarPagosMesa: no hay mesa activa");
      return;
    }

    const payload = {
      numero: mesa,
      filas: MesasState.pedidos,
      pagos: MesasState.pagos,
      usuario: window.currentUser || ""
    };

    try {
      // 🖥️ Electron
      if (window.electronAPI?.guardarMesaActiva) {
        await window.electronAPI.guardarMesaActiva(payload);
        console.log("💾 Pagos guardados (Electron)", MesasState.pagos);
      }

      // 🌐 Web
      else if (window.socket) {
        window.socket.emit("guardar-mesa-activa", payload);
        console.log("💾 Pagos guardados (Web)", MesasState.pagos);
      }

    } catch (err) {
      console.error("❌ guardarPagosMesa falló:", err);
    }
  }


//el original
// =====================================================
// 📤 ENVIAR MESA AL CIERRE — DEFINITIVO (con descuento real)
// =====================================================
async function enviarMesaActual() {
  const mesa = MesasState.mesaActual;
  if (!mesa) return;

  // =========================
  // 🧮 SUBTOTAL
  // =========================
  let subtotal = 0;

  MesasState.pedidos.forEach(p => {
    subtotal +=
      Number(p.precioUnit || 0) *
      Number(p.cantidades?.total || 0);
  });

  // =========================
  // 🏷️ DESCUENTO
  // =========================
  let totalFinal = subtotal;

  if (descuentoActivo) {
    const descuento = subtotal * PORC_DESCUENTO;
    totalFinal = subtotal - descuento;
  }

  // 🔥 REDONDEO FINAL
  totalFinal = Math.round(totalFinal);

  // =========================
  // 💳 TOTAL PAGOS
  // =========================
  let totalPagos = 0;

  MesasState.pagos.forEach(p => {
    totalPagos += Number(p.monto || 0);
  });

  // =========================
  // ❌ VALIDACIÓN
  // =========================
  if (totalPagos < totalFinal) {
    const box = document.getElementById("mensaje-molesto");
    if (box) {
      box.innerHTML = `
        ⚠️ Pagos insuficientes<br>
        Total: <strong>${totalFinal.toLocaleString("es-PY")} Gs</strong><br>
        Pagado: <strong>${totalPagos.toLocaleString("es-PY")} Gs</strong>
      `;
      box.style.display = "block";

      setTimeout(() => {
        box.style.display = "none";
        box.innerHTML = "";
      }, 4000);
    }
    return;
  }

  // =========================
  // 📦 PAYLOAD CIERRE
  // =========================
  const payload = {
    numero: mesa,
    items: MesasState.pedidos.map(p => ({
      consumicion: p.producto,
      cantidad: p.cantidades.total,
      agregados: p.agregados || [],
      total: p.precioUnit * p.cantidades.total
    })),
    pagos: MesasState.pagos,
    total: totalFinal
  };

  // =========================
  // 🟣 ENVIAR AL MAIN
  // =========================
  window.electronAPI?.enviarCierreMesa(payload);

  // =========================
  // 🧹 LIMPIAR BACKEND
  // =========================
  if (window.electronAPI?.cerrarMesaActiva) {
    await window.electronAPI.cerrarMesaActiva(mesa);
  }

  // =========================
  // 🧹 LIMPIAR FRONT
  // =========================
  MesasState.mesaActual = null;
  MesasState.pedidos = [];
  MesasState.pagos = [];

  // 🔥 Reset descuento
  descuentoActivo = false;

  limpiarTablaPedidos();

  const listaPagos = document.querySelector(".lista-pagos-mesa");
  if (listaPagos) listaPagos.innerHTML = "";

  volverAlGridMesas();
}
  // =====================================================
  // 🖨️ IMPRIMIR MESA — FUNCIÓN REAL (MODELO NUEVO)
  // =====================================================
  // =====================================================
// 🖨️ IMPRIMIR MESA — CON DESCUENTO + PROPINA SUGERIDA
// =====================================================
function imprimirMesaDesdeState() {
  if (!window.electronAPI) {
    console.error("❌ No existe electronAPI");
    return;
  }

  const numero = MesasState.mesaActual;
  if (!numero) {
    alert("No hay mesa seleccionada");
    return;
  }

  // =========================
  // 🧮 TOTAL MESA (con descuento)
  // =========================
  let subtotal = 0;

  (MesasState.pedidos || []).forEach(p => {
    const precio = Number(p?.precioUnit ?? 0);
    const cantidad = Number(p?.cantidades?.total ?? 0);
    if (!isNaN(precio) && !isNaN(cantidad)) subtotal += precio * cantidad;
  });

  subtotal = Math.round(subtotal);

  let totalMesa = subtotal;

  if (descuentoActivo === true) {
    const desc = subtotal * Number(PORC_DESCUENTO || 0);
    totalMesa = subtotal - desc;
  }

  totalMesa = Math.round(Number(totalMesa || 0));

  // =========================
  // 📦 OBJETO PARA TICKET (MISMO ESQUEMA QUE DELIVERY)
  // =========================
  const mesaParaTicket = {
    numero: `Mesa ${numero}`,
    totalMesa: totalMesa.toLocaleString("es-ES") + " Gs",
    items: (MesasState.pedidos || []).map(p => ({
      cantidad: Number(p?.cantidades?.total ?? 0),
      consumicion: String(p?.producto ?? ""),
      agregados: Array.isArray(p?.agregados) ? p.agregados : [],
      total: (
        Math.round(
          Number(p?.precioUnit ?? 0) *
          Number(p?.cantidades?.total ?? 0)
        )
      ).toLocaleString("es-ES") + " Gs"
    }))
  };

  console.log("🧾 DEBUG totalMesa (MESAS):", mesaParaTicket.totalMesa);

  const html = generarTicketHTML_Gestor(mesaParaTicket);

  window.electronAPI
    .imprimirHTMLDirecto(html)
    .then(res => {
      if (res.ok) console.log("🟢 Ticket MESA impreso");
      else console.error("❌ Error impresión mesa:", res.error);
    })
    .catch(err => console.error("❌ Excepción impresión mesa:", err));
}
  // 🧾 HTML TICKET — COMPARTIDO (MESAS / DELIVERY)
  // =====================================================
function generarTicketHTML_Gestor(mesa) {
  const fecha = new Date().toLocaleString("es-ES");

  let itemsHTML = "";

  (mesa.items || []).forEach(it => {
    itemsHTML += `
      <div style="margin-bottom:6px; text-align:left;">
        <div>
          ${it.cantidad}x ${it.consumicion} - ${it.total}
        </div>

        ${
          Array.isArray(it.agregados)
            ? it.agregados.map(a => {
                if (typeof a === "string") {
                  return `&nbsp;&nbsp;+ ${a}<br>`;
                }
                if (a.precio > 0) {
                  return `&nbsp;&nbsp;+ ${a.nombre} (${a.precio.toLocaleString("es-ES")} Gs)<br>`;
                }
                return `&nbsp;&nbsp;+ ${a.nombre}<br>`;
              }).join("")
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
      <div style="font-size: 36px; font-weight: bold; letter-spacing: 4px;">
        𝓒𝓻𝓮𝓹𝓹𝔂
      </div>

      <br><br><br><br>

      <strong>${mesa.numero}</strong><br>
      ${fecha}
      <hr>

      <div style="margin-top: 8px; text-align:left;">
        ${itemsHTML}
      </div>

      <hr>

      <div style="font-size: 18px; font-weight: bold;">
        Total: ${mesa.totalMesa}
      </div>

      <div style="margin-top:10px;">
        ¡Gracias por su visita!
      </div>
    </body>
  </html>
  `;
}




// IMPRESION DE PEDIDOS PARA COCINA 


// =====================================================
// 🖨️ GENERAR HTML PEDIDO MESA (SIN CONTADOR GLOBAL)
// =====================================================

// =====================================================
// ✅ MARCAR PEDIDOS COMO ENTREGADOS (LISTO) — MESA ACTUAL
// =====================================================
async function marcarPedidoEntregadoMesaActual() {
  const mesaNum = MesasState.mesaActual;
  if (!mesaNum) return;

  let huboCambio = false;

  MesasState.pedidos.forEach(p => {
    const total = Number(p.cantidades?.total || 0);
    const enviadas = Number(p.cantidades?.enviadas || 0);

    if (total > 0 && enviadas === total) {
      p.estado = "Listo";
      huboCambio = true;
    }
  });

  if (!huboCambio) return;

  // 🔁 UI
  MesasState.pedidos.forEach(p => {
    const tr = document.querySelector(`#lista-pedidos tr[data-id="${p.id}"]`);
    if (!tr) return;

    const total = Number(p.cantidades?.total || 0);
    const enviadas = Number(p.cantidades?.enviadas || 0);

    const span = tr.querySelector(".p-estado");
    if (span) span.textContent = `Listo ${enviadas}/${total}`;
  });

  // ⏱️ resetear contador de demora
  delete window.__tiemposEnvioMesas[Number(mesaNum)];

  // 💾 persistir estado (como ya tenías)
  const payload = {
    numero: mesaNum,
    filas: MesasState.pedidos,
    pagos: MesasState.pagos,
    usuario: window.currentUser || ""
  };

  try {
    if (window.electronAPI?.guardarMesaActiva) {
      await window.electronAPI.guardarMesaActiva(payload);
    } else if (window.socket) {
      window.socket.emit("guardar-mesa-activa", payload);
    }
  } catch (err) {
    console.error("❌ Error guardando estado entregado:", err);
  }

  // 🟢 refrescar grid (pasa a verde)
  crearGridMesas();
}

// 🔓 export para onclick
window.marcarPedidoEntregadoMesaActual = marcarPedidoEntregadoMesaActual;

////

function generarHTMLPedidoMesa(mesa, notaManual = "") {
  const fecha = new Date().toLocaleString("es-ES");

  const filas = Array.isArray(mesa.filas) ? mesa.filas : [];

  const pendientes = filas.filter(f =>
    f.cantidades &&
    Number(f.cantidades.total) > Number(f.cantidades.enviadas || 0)
  );

  if (pendientes.length === 0) return null;

  // ============================
  // 🔢 CONTADOR GLOBAL REAL
  // ============================
  window.__contadorPedidosGlobal = (window.__contadorPedidosGlobal || 0) + 1;
  const numeroPedido = window.__contadorPedidosGlobal;

  // ============================
  // 📝 BLOQUE DE NOTA (CORREGIDO)
  // ============================
  // Usamos la notaManual que pasamos desde imprimirPedidoMesa
  let bloqueNotaHTML = "";
  if (notaManual && notaManual.trim() !== "") {
    bloqueNotaHTML = `
      <div style="
        background: #000; 
        color: #fff; 
        padding: 10px; 
        margin: 10px 0; 
        text-align: center; 
        font-weight: bold; 
        font-size: 18px; 
        border: 2px solid #000;
        text-transform: uppercase;
      ">
        ⚠️ NOTA: ${notaManual}
      </div>
    `;
  }

  let itemsHTML = "";

  pendientes.forEach(f => {
    const cantidadPendiente = Number(f.cantidades.total) - Number(f.cantidades.enviadas || 0);

    itemsHTML += `
      <div style="margin-bottom:6px; text-align:left;">
        <div style="font-size: 16px; font-weight: bold;">
          ${cantidadPendiente}x ${f.producto}
        </div>
        ${
          Array.isArray(f.agregados)
            ? f.agregados.map(a => `&nbsp;&nbsp;+ ${a}<br>`).join("")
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
      <div style="font-size: 22px; font-weight: bold;">
        PEDIDO #${numeroPedido}
      </div>

      <br>

      <strong style="font-size: 18px;">Mesa ${mesa.numero}</strong><br>
      ${fecha}

      <hr>

      ${bloqueNotaHTML}

      <div style="margin-top: 8px; text-align:left;">
        ${itemsHTML}
      </div>

      <hr>
    </body>
  </html>
  `;
}
//
  // =====================================================
  // 🖨️ IMPRIMIR MESA — FUNCIÓN PUENTE (HTML)
  // =====================================================
  // =====================================================
  // 🖨️ IMPRESIÓN DIRECTA DE HTML (TICKETS / MESAS)
  // =====================================================
 
// =====================================================
// 🖨️ IMPRIMIR PEDIDO (ELECTRON + WEB)
// - Electron: imprime directo (imprimirHTMLDirecto)
// - Web: le avisa a Electron por Socket (imprimir-pedido-mesa)
// =====================================================
// =====================================================
// 🖨️ IMPRIMIR PEDIDO (MODELO ACTUAL CORREGIDO)
// =====================================================
async function imprimirPedidoMesa(numeroMesa = null) {
  const numero = numeroMesa ?? MesasState.mesaActual;
  if (!numero) return;

  // 1️⃣ CAPTURA INMEDIATA: "Congelamos" el texto antes de que nada lo borre
  const inputNota = document.getElementById("nota-temporal-input");
  const notaParaImprimir = inputNota ? inputNota.value.trim() : "";
  
  // Guardamos en el estado local como backup
  MesasState.notaTemporal = notaParaImprimir;

  const esElectron = !!window.electronAPI && typeof window.electronAPI.imprimirHTMLDirecto === "function";

  // =====================================================
  // 🌐 CASO WEB (Celular del Mozo)
  // =====================================================
  if (!esElectron) {
    if (window.socket) {
      console.log("📡 Enviando impresión desde WEB con nota:", notaParaImprimir);
      
      window.socket.emit("imprimir-pedido-mesa", {
        numero: numero,
        nota: notaParaImprimir
      });

      // Borramos la nota en el celular tras enviar con éxito al socket
      limpiarNotaDespuesDeImprimir();
    } else {
      console.error("❌ No hay socket conectado");
    }
    return;
  }

  // =====================================================
  // 🖥️ CASO ELECTRON (PC Principal)
  // =====================================================
  const mesaObj = {
    numero: numero,
    filas: MesasState.pedidos
  };

  if (!Array.isArray(mesaObj.filas) || mesaObj.filas.length === 0) {
    console.warn("⚠️ No hay pedidos para imprimir");
    return;
  }

  // 🔥 CRUCIAL: Pasamos la nota capturada como segundo argumento 
  // para que no dependa de variables globales que puedan cambiar.
  const html = generarHTMLPedidoMesa(mesaObj, notaParaImprimir);
  
  if (!html) return;

  try {
    // Enviamos el HTML que YA CONTIENE la nota
    const res = await window.electronAPI.imprimirHTMLDirecto(html);

    if (res?.ok) {
      // 🧹 LIMPIEZA POST-IMPRESIÓN: Solo si el papel salió físicamente
      limpiarNotaDespuesDeImprimir();

      // Marcamos los pedidos como enviados
      MesasState.pedidos.forEach(p => {
        const total = Number(p.cantidades?.total || 0);
        const enviadas = Number(p.cantidades?.enviadas || 0);
        if (total > enviadas) {
          p.cantidades.enviadas = total;
          p.estado = "Enviado";
        }
      });

      // Guardamos el estado en MongoDB
      if (window.electronAPI?.guardarMesaActiva) {
        await window.electronAPI.guardarMesaActiva({
          numero: numero,
          filas: MesasState.pedidos,
          pagos: MesasState.pagos,
          usuario: window.currentUser || ""
        });
      }

      console.log("🟡 Pedido impreso con nota y marcado como enviado.");
      crearGridMesas();
    } else {
      console.error("❌ La impresora no respondió OK. La nota se mantiene en pantalla.");
    }
  } catch (err) {
    console.error("❌ Excepción en proceso de impresión:", err);
  }
}

/**
 * Función auxiliar para limpiar rastro de notas
 */
function limpiarNotaDespuesDeImprimir() {
  MesasState.notaTemporal = "";
  const el = document.getElementById("nota-temporal-input");
  if (el) el.value = "";
}

/**
 * 🧹 Función auxiliar para limpiar la nota de la pantalla y la memoria
 */
function limpiarNotaDespuesDeImprimir() {
  // 1. Borrar de la memoria RAM
  MesasState.notaTemporal = ""; 
  
  // 2. Borrar del cuadro de texto en la pantalla
  const inputNota = document.getElementById("nota-temporal-input");
  if (inputNota) {
    inputNota.value = "";
  }
}
// 🔥 PEDIDOS (NO CUENTA)
window.imprimirPedidoMesaActual = () => imprimirPedidoMesa();

// 🧾 CUENTA
function imprimirMesaActual() {
  return imprimirMesaDesdeState();
}

window.imprimirMesaDesdeState = imprimirMesaDesdeState;
window.imprimirMesaActual = imprimirMesaActual;

  // =====================================================
    // 🌐 EXPORTS (para onclick del HTML)
    // (NO lo borres si tu HTML usa onclick="...") 
    // =====================================================
    window.agregarFilaMesaActual = agregarFilaMesaActual;
    window.abrirMesa = abrirMesa;
    window.volverAlGridMesas = volverAlGridMesas;
    window.crearGridMesas = crearGridMesas;
    window.imprimirMesaActual = imprimirMesaActual;
    window.enviarMesaActual = enviarMesaActual;
    window.enviarACocina = enviarACocina;
