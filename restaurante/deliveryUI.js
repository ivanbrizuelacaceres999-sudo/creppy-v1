// =====================================================
// 🧩 DELIVERY UI — GRID FIRST + MI-SELECT + PEDIDOS PRO (FULL)
// ✅ Memoria REAL: Mongo (DeliveryActivos) vía IPC
// ✅ Guarda SIEMPRE después de cambios (agregar/merge/eliminar/enviar/pagos)
// ✅ Reconstruye robusto (soporta datos viejos)
// ✅ FIX: AGREGADOS DINÁMICOS (igual que mesasUI.js)
// =====================================================

console.log("🧩 deliveryUI.js cargado");

// =====================================================
// 🧪 LOGS
// =====================================================
function LOGD(...a) {
  console.log("🧪 DELIVERY:", ...a);
}
function WARND(...a) {
  console.warn("⚠️ DELIVERY:", ...a);
}
function ERRD(...a) {
  console.error("🧨 DELIVERY:", ...a);
}

// =====================================================
// 🔧 ESTADO GLOBAL
// =====================================================
const DeliveryState = {
  deliveryActual: null,
  pedidos: [], // {id, producto, agregados[], precioUnit, cantidades:{total,enviadas}}
  pagos: []    // {id, metodo, monto}
};

// =====================================================
// ⏳ ESPERAR DATOS
// - Espera productosVenta + productosVentaSubmenus (para mi-select acordeón)
// =====================================================
function esperarDatosDelivery() {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const i = setInterval(() => {
      const okProductos = Array.isArray(window.productosVenta);
      const okSubmenus = Array.isArray(window.productosVentaSubmenus);

      if (okProductos && okSubmenus) {
        clearInterval(i);
        LOGD("✅ esperarDatosDelivery OK", {
          ms: Date.now() - t0,
          productos: window.productosVenta.length,
          submenus: window.productosVentaSubmenus.length
        });
        resolve();
      }
    }, 50);
  });
}

// ====================================================
// =====================================================
// 💾 GUARDAR DELIVERY ACTIVO (IPC SAFE 100%)
// =====================================================
async function guardarDeliveryEnMongo(motivo = "") {
  try {
    const numero = DeliveryState.deliveryActual;
    if (!numero) return;

    // 🔒 SANITIZAR TODO
    const filasLimpias = JSON.parse(JSON.stringify(DeliveryState.pedidos || []));
    const pagosLimpios = JSON.parse(JSON.stringify(DeliveryState.pagos || []));

    // ⚠️ usuario DEBE SER STRING PLANO
    const usuarioPlano =
      typeof window.currentUser === "string"
        ? window.currentUser
        : (window.currentUser?.nombre || window.currentUser?.email || "");

    const payload = {
      numero,
      filas: filasLimpias,
      pagos: pagosLimpios,
      usuario: String(usuarioPlano)
    };

    LOGD("💾 guardarDeliveryEnMongo", {
      motivo,
      numero,
      filas: payload.filas.length,
      pagos: payload.pagos.length,
      usuario: payload.usuario
    });

    if (!window.electronAPI?.guardarDeliveryActivo) {
      console.warn("⚠️ guardarDeliveryActivo no existe");
      return;
    }

    const r = await window.electronAPI.guardarDeliveryActivo(payload);

    if (!r || r.ok === false) {
      console.error("❌ guardarDeliveryActivo respondió error:", r);
    }

  } catch (err) {
    console.error("❌ Error guardando delivery en Mongo:", err);
  }
}


// =====================================================
// 💰 HELPERS
// =====================================================
function formatearGs(n) {
  return "Gs " + Math.max(0, Number(n) || 0).toLocaleString("es-PY");
}

function uid() {
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function obtenerPrecioUnitario(nombre) {
  if (!Array.isArray(window.productosVenta)) return 0;
  const p = window.productosVenta.find(x => x?.nombre === nombre);
  return Number(p?.precio || 0) || 0;
}

// alias (para que se lea mejor)
function obtenerPrecioAgregado(nombre) {
  return obtenerPrecioUnitario(nombre);
}

// =====================================================
// 🧠 MERGE
// =====================================================
function normalizarAgregados(arr) {
  return (Array.isArray(arr) ? arr : [])
    .map(a => String(a || "").trim())
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));
}

function clavePedido(producto, agregados) {
  const p = String(producto || "").trim();
  const ag = normalizarAgregados(agregados).join("|");
  return `${p}__${ag}`;
}

// =====================================================
// 🧩 NORMALIZAR PEDIDO (para reconstrucción)
// soporta:
// - NUEVO: {id, producto, agregados, precioUnit, cantidades:{total,enviadas}}
// - LEGADO: {cant, cantidad, entregado, consumicion, precio, ...}
// =====================================================
function normalizarPedido(p) {
  const producto = String(p?.producto ?? p?.consumicion ?? "").trim();
  const agregados = Array.isArray(p?.agregados) ? p.agregados : [];
  const precioUnit = Number(p?.precioUnit ?? p?.precio ?? 0) || 0;

  let total = Number(p?.cantidades?.total ?? p?.cant ?? p?.cantidad ?? 0);
  let enviadas = Number(p?.cantidades?.enviadas ?? p?.entregado ?? 0);

  if (!Number.isFinite(total) || total <= 0) total = 1;
  if (!Number.isFinite(enviadas) || enviadas < 0) enviadas = 0;
  if (enviadas > total) enviadas = total;

  return {
    id: String(p?.id || uid()),
    producto,
    agregados,
    precioUnit,
    cantidades: { total, enviadas }
  };
}

// =====================================================
// 🧮 TOTAL
// =====================================================
function recalcularTotalDelivery() {
  let total = 0;

  DeliveryState.pedidos.forEach(p => {
    total += Number(p.precioUnit || 0) * Number(p.cantidades?.total || 0);
  });

  const t = document.getElementById("total-delivery");
  if (t) t.textContent = formatearGs(total);

  const t2 = document.getElementById("total-delivery-header");
  if (t2) t2.textContent = formatearGs(total);
}

// =====================================================
// 🟣 MI SELECT SIMPLE (base, por si se usa en algún lado)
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
// - Copiado del modelo de mesasUI.js para que delivery sea autónomo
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
// 📦 AGREGADOS DINÁMICOS (IGUAL QUE MESAS)
// - usa window.productosVentaSubmenus (grupo "Agregados")
// =====================================================
function obtenerGrupoAgregados() {
  const grupo = (window.productosVentaSubmenus || []).find(g => g.sub === "Agregados");
  return grupo ? [{ sub: "Agregados", items: grupo.items || [] }] : [];
}

function actualizarInputsAgregadosDelivery(tr, cantidad) {
  const contAg = tr.querySelector(".agregados-dinamicos");
  if (!contAg) return;

  const cant = Math.max(0, parseInt(String(cantidad || 0), 10) || 0);
  contAg.innerHTML = "";

  const dataAgregados = obtenerGrupoAgregados();

  if (!dataAgregados.length) {
    // si no hay grupo agregados, igual dejamos claro
    if (cant > 0) {
      WARND("⚠️ No existe grupo 'Agregados' en productosVentaSubmenus");
    }
    return;
  }

  for (let i = 1; i <= cant; i++) {
    const fila = document.createElement("div");
    fila.className = "agregado-item-row";

    crearMiSelectAcordeon(
      fila,
      dataAgregados,
      `Agregado ${i}`
    );

    contAg.appendChild(fila);
  }

  LOGD("🧩 Agregados renderizados", { cant });
}

// =====================================================
// 🧾 FORMULARIO (con agregados funcionando)
// =====================================================
function reconstruirFormularioDelivery() {
  const tbody = document.getElementById("ordenes-delivery");
  if (!tbody) {
    WARND("⚠️ No existe #ordenes-delivery");
    return;
  }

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

  // ✅ consumición con acordeón
  const tdCons = tr.querySelector(".td-cons");
  crearMiSelectAcordeon(
    tdCons,
    window.productosVentaSubmenus || [],
    "Seleccionar consumisión"
  );

  // ✅ agregados dinámicos (MISMA lógica que mesas)
  const inputCantAg = tr.querySelector(".cantidad-agregados");
  inputCantAg.addEventListener("input", () => {
    actualizarInputsAgregadosDelivery(tr, inputCantAg.value);
  });

  // render inicial
  actualizarInputsAgregadosDelivery(tr, inputCantAg.value);

  tbody.appendChild(tr);

  LOGD("🧾 Formulario delivery reconstruido");
}

// =====================================================
// 🧾 TABLA PEDIDOS
// =====================================================
function limpiarTablaDelivery() {
  const tbody = document.getElementById("lista-pedidos-delivery");
  if (tbody) tbody.innerHTML = "";
  DeliveryState.pedidos = [];
  recalcularTotalDelivery();
}

function actualizarFilaUI(tr, p) {
  if (!tr) return;

  const tdCant = tr.querySelector(".p-cant");
  if (tdCant) tdCant.textContent = p.cantidades.total;

  const tdEstado = tr.querySelector(".p-estado");
  if (tdEstado) tdEstado.textContent = `Enviado ${p.cantidades.enviadas}/${p.cantidades.total}`;

  const tdTotal = tr.querySelector(".p-total");
  if (tdTotal) tdTotal.textContent = formatearGs(p.precioUnit * p.cantidades.total);

  const tdAgs = tr.querySelector(".p-ags");
  if (tdAgs) tdAgs.textContent = p.agregados.length ? p.agregados.join(", ") : "-";
}

function crearFilaPedidoDelivery(p) {
  const tr = document.createElement("tr");
  tr.dataset.id = p.id;

  tr.innerHTML = `
    <td class="p-cant">${p.cantidades.total}</td>
    <td class="p-prod">${p.producto}</td>
    <td class="p-ags">${p.agregados.length ? p.agregados.join(", ") : "-"}</td>
    <td class="p-unit">${formatearGs(p.precioUnit)}</td>
    <td class="p-total">${formatearGs(p.precioUnit * p.cantidades.total)}</td>
    <td class="p-estado">Enviado ${p.cantidades.enviadas}/${p.cantidades.total}</td>
    <td><button class="btn-eliminar-pedido" type="button">✖</button></td>
  `;

  tr.querySelector(".btn-eliminar-pedido").onclick = async () => {

    // 🔴 SIN RESTRICCIONES (aunque esté enviado)
    DeliveryState.pedidos = DeliveryState.pedidos.filter(x => x.id !== p.id);

    tr.remove();
    recalcularTotalDelivery();

    await guardarDeliveryEnMongo("eliminar");
  };

  return tr;
}

// =====================================================
// ➕ AGREGAR / MERGE
// =====================================================
async function agregarPedidoDelivery(pedido, motivo = "agregar") {
  const tbody = document.getElementById("lista-pedidos-delivery");
  if (!tbody) {
    WARND("⚠️ No existe #lista-pedidos-delivery");
    return;
  }

  const pedidoN = normalizarPedido(pedido);
  if (!pedidoN.producto) {
    WARND("⚠️ pedido sin producto, se ignora", pedidoN);
    return;
  }

  const key = clavePedido(pedidoN.producto, pedidoN.agregados);
  const existente = DeliveryState.pedidos.find(
    x => clavePedido(x.producto, x.agregados) === key
  );

  if (existente) {
    existente.cantidades.total += pedidoN.cantidades.total;

    const tr = tbody.querySelector(`tr[data-id="${existente.id}"]`);
    actualizarFilaUI(tr, existente);

    recalcularTotalDelivery();
    await guardarDeliveryEnMongo("merge");
    return;
  }

  DeliveryState.pedidos.push(pedidoN);
  tbody.appendChild(crearFilaPedidoDelivery(pedidoN));

  recalcularTotalDelivery();
  await guardarDeliveryEnMongo(motivo);
}

// =====================================================
// ✅ LECTURAS DEL FORM (igual idea que mesas)
// =====================================================
function leerConsumisionSeleccionadaDelivery(trForm) {
  const sel = trForm.querySelector(".td-cons .mi-select");
  return sel?.value || "";
}

function leerAgregadosSeleccionadosDelivery(trForm) {
  const agregados = [];
  trForm.querySelectorAll(".agregados-dinamicos .mi-select").forEach((sel) => {
    const v = sel.value || "";
    if (v) agregados.push(v);
  });
  return agregados;
}

// =====================================================
// ➕ AGREGAR ORDEN (desde formulario a pedidos)
// =====================================================
async function agregarFilaDeliveryActual() {
  const tr = document.querySelector("#ordenes-delivery tr");
  if (!tr) return;

  if (!DeliveryState.deliveryActual) {
    alert("Abrí un delivery primero");
    return;
  }

  const cant = Math.max(
    1,
    parseInt(tr.querySelector(".cantidad-consumision")?.value || "1", 10)
  );

  const producto = leerConsumisionSeleccionadaDelivery(tr);
  if (!producto) {
    alert("Seleccioná una consumisión");
    return;
  }

  const agregados = leerAgregadosSeleccionadosDelivery(tr);

  const precioBase = obtenerPrecioUnitario(producto);

  let totalAgregados = 0;
  agregados.forEach(a => {
    totalAgregados += obtenerPrecioAgregado(a);
  });

  const precioUnit = precioBase + totalAgregados;

  const pedido = {
    id: uid(),
    producto,
    agregados,
    precioUnit,
    cantidades: { total: cant, enviadas: 0 }
  };

  LOGD("➕ agregarFilaDeliveryActual", pedido);

  await agregarPedidoDelivery(pedido, "agregarFilaDeliveryActual");

  // reset (clave: vuelve a enganchar agregados)
  reconstruirFormularioDelivery();
}

// =====================================================
// 🍳 COCINA (DELIVERY)
// =====================================================
async function enviarACocinaDelivery() {
  const del = DeliveryState.deliveryActual;
  if (!del) return;

  const pendientes = DeliveryState.pedidos
    .map(p => {
      const total = Number(p.cantidades?.total || 0);
      const enviadas = Number(p.cantidades?.enviadas || 0);
      const faltan = total - enviadas;
      return faltan > 0 ? { p, cantidad: faltan } : null;
    })
    .filter(Boolean);

  if (!pendientes.length) {
    alert("No hay pedidos pendientes");
    return;
  }

  const payload = {
    tipo: "delivery",
    referencia: String(del),
    items: pendientes.map(x => ({
      consumicion: x.p.producto,
      cantidad: x.cantidad,
      agregados: Array.isArray(x.p.agregados) ? [...x.p.agregados] : []
    }))
  };

  LOGD("🍳 enviarACocinaDelivery payload:", payload);

  if (!window.electronAPI?.cocinaRecibirPedido) {
    ERRD("❌ No existe electronAPI.cocinaRecibirPedido");
    alert("No existe conexión con cocina");
    return;
  }

  try {
    const r = await window.electronAPI.cocinaRecibirPedido(payload);
    if (r && r.ok === false) {
      ERRD("❌ cocinaRecibirPedido devolvió error:", r);
      alert("Error enviando a cocina");
      return;
    }

    // marcar enviadas
    pendientes.forEach(x => {
      x.p.cantidades.enviadas = x.p.cantidades.total;
    });

    // actualizar UI
    const tbody = document.getElementById("lista-pedidos-delivery");
    if (tbody) {
      DeliveryState.pedidos.forEach(p => {
        const tr = tbody.querySelector(`tr[data-id="${p.id}"]`);
        actualizarFilaUI(tr, p);
      });
    }

    await guardarDeliveryEnMongo("enviarACocina");
    LOGD("✅ Cocina OK (delivery)");

  } catch (e) {
    ERRD("❌ Error enviarACocinaDelivery:", e);
    alert("Error enviando a cocina");
  }
}

// =====================================================
// 💰 PAGOS (opcional pero recomendado: igual que mesas)
// - Si tu HTML no tiene .metodo-pago-delivery, no rompe.
// =====================================================
function agregarMetodoPagoDelivery() {
  const cont = document.querySelector(".metodo-pago-delivery");
  if (!cont) {
    WARND("⚠️ No existe .metodo-pago-delivery (UI pagos)");
    return;
  }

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

    <input type="number" class="input-monto-pago admin" placeholder="Monto" min="0" />

    <button type="button" class="btn-guardar-pago admin">💾</button>
    <button type="button" class="btn-cancelar-pago admin">✖</button>
  `;

  form.querySelector(".btn-guardar-pago").onclick = async () => {
    await guardarPagoDelivery(form);
  };

  form.querySelector(".btn-cancelar-pago").onclick = () => {
    form.remove();
  };

  cont.appendChild(form);
}

async function guardarPagoDelivery(form) {
  const metodo = form.querySelector(".input-metodo-pago")?.value;
  const monto = Number(form.querySelector(".input-monto-pago")?.value || 0);

  if (!metodo) {
    alert("Seleccioná un método de pago");
    return;
  }
  if (monto <= 0) {
    alert("Ingresá un monto válido");
    return;
  }

  const pago = { id: uid(), metodo, monto };

  if (!Array.isArray(DeliveryState.pagos)) DeliveryState.pagos = [];
  DeliveryState.pagos.push(pago);

  await guardarDeliveryEnMongo("guardarPago");
  form.remove();
  renderPagosDelivery();
}

function renderPagosDelivery() {
  const cont = document.querySelector(".metodo-pago-delivery");
  if (!cont) return;

  cont.querySelectorAll(".pago-item").forEach(el => el.remove());

  (DeliveryState.pagos || []).forEach(p => {
    const fila = document.createElement("div");
    fila.className = "pago-item admin";
    fila.dataset.id = p.id;

    fila.innerHTML = `
      <span class="pago-metodo">${p.metodo}</span>
      <span class="pago-monto">${formatearGs(p.monto)}</span>
      <button type="button" class="btn-eliminar-pago admin">✖</button>
    `;

    fila.querySelector(".btn-eliminar-pago").onclick = async () => {
      DeliveryState.pagos = DeliveryState.pagos.filter(x => x.id !== p.id);
      await guardarDeliveryEnMongo("eliminarPago");
      renderPagosDelivery();
    };

    cont.appendChild(fila);
  });
}

// =====================================================
// 🧱 GRID DELIVERY
// =====================================================
async function crearGridDelivery() {
  const cont = document.getElementById("delivery-grid");
  if (!cont) return;

  cont.innerHTML = "";

  try {
    if (!window.electronAPI?.obtenerDelivery) {
      console.error("❌ No existe electronAPI.obtenerDelivery");
      return;
    }
    if (!window.electronAPI?.obtenerDeliveryActivos) {
      console.error("❌ No existe electronAPI.obtenerDeliveryActivos");
      return;
    }

    const deliveries = await window.electronAPI.obtenerDelivery();
    const activos = await window.electronAPI.obtenerDeliveryActivos();

    console.log("🧱 crearGridDelivery", {
      deliveries: Array.isArray(deliveries) ? deliveries.length : deliveries,
      activos: Array.isArray(activos) ? activos.length : activos
    });

    (deliveries || []).forEach((d) => {
      const btn = document.createElement("button");
      btn.className = "mesa-cuadro";
      btn.textContent = `Delivery ${d.numero}`;

      const activo = (activos || []).find(
        (x) => String(x?.numero) === String(d?.numero)
      );

      const filas = Array.isArray(activo?.filas) ? activo.filas : [];

      // 🟣 / 🟡 colores
      if (filas.length > 0) {
        const hayEnviados = filas.some(
          (f) => Number(f?.cantidades?.enviadas || 0) > 0
        );

        if (hayEnviados) {
          // 🟡 amarillo
          btn.classList.add("delivery-enviado");
          btn.style.background = "#f1c40f";
          btn.style.color = "#000";
        } else {
          // 🟣 lila
          btn.classList.add("delivery-con-items");
          btn.style.background = "#9b59b6";
          btn.style.color = "#fff";
        }
      }

      btn.onclick = () => abrirDelivery(d.numero);
      cont.appendChild(btn);
    });
  } catch (e) {
    console.error("❌ Error crearGridDelivery:", e);
  }
}

// =====================================================
// 🔁 NAVEGACIÓN
// =====================================================
async function abrirDelivery(numero) {
  DeliveryState.deliveryActual = numero;

  document.querySelectorAll(".delivery-numero-texto")
    .forEach(el => (el.textContent = String(numero)));

  const grid = document.getElementById("delivery-grid");
  const cont = document.getElementById("delivery-container");

  if (grid) grid.style.display = "none";
  if (cont) cont.style.display = "block";

  limpiarTablaDelivery();
  DeliveryState.pagos = [];
  renderPagosDelivery();

  if (!window.electronAPI?.obtenerDeliveryActivos) {
    ERRD("❌ No existe electronAPI.obtenerDeliveryActivos");
    reconstruirFormularioDelivery();
    return;
  }

  const activos = await window.electronAPI.obtenerDeliveryActivos();
  LOGD("📥 obtenerDeliveryActivos:", activos?.length);

  const d = (activos || []).find(x => String(x.numero) === String(numero));

  // si no existe en mongo, crear doc vacío
  if (!d) {
    LOGD("🆕 No existe en Mongo, creando delivery vacío");
    await guardarDeliveryEnMongo("abrir-vacio");
  } else {
    // reconstruir filas SIN guardar por cada fila
    const filas = Array.isArray(d.filas) ? d.filas : [];

    filas.forEach(p => {
      DeliveryState.pedidos.push(normalizarPedido(p));
    });

    // pagos si existen
    DeliveryState.pagos = Array.isArray(d.pagos) ? d.pagos : [];
    renderPagosDelivery();

    const tbody = document.getElementById("lista-pedidos-delivery");
    if (tbody) {
      DeliveryState.pedidos.forEach(p => tbody.appendChild(crearFilaPedidoDelivery(p)));
    }

    recalcularTotalDelivery();
  }

  reconstruirFormularioDelivery();

  LOGD("✅ abrirDelivery OK", {
    numero,
    pedidos: DeliveryState.pedidos.length,
    pagos: DeliveryState.pagos.length
  });
}

function volverAlGridDelivery() {
  DeliveryState.deliveryActual = null;

  const cont = document.getElementById("delivery-container");
  const grid = document.getElementById("delivery-grid");

  if (cont) cont.style.display = "none";
  if (grid) grid.style.display = "grid";

  crearGridDelivery();
}

// =====================================================
// 🚀 INIT
// - Requiere que existan estas funcs globales (de tu proyecto):
//   - cargarProductosVenta()
//   - construirSubmenusProductosVenta()
// =====================================================
document.addEventListener("DOMContentLoaded", async () => {
  try {
    LOGD("🚀 INIT start");

    if (typeof cargarProductosVenta !== "function") {
      throw new Error("No existe cargarProductosVenta() (necesario)");
    }
    if (typeof construirSubmenusProductosVenta !== "function") {
      throw new Error("No existe construirSubmenusProductosVenta() (necesario)");
    }

    await cargarProductosVenta();
    construirSubmenusProductosVenta();

    await esperarDatosDelivery();

    await crearGridDelivery();
    reconstruirFormularioDelivery();

    // si tu HTML usa onclick
    window.crearGridDelivery = crearGridDelivery;
    window.abrirDelivery = abrirDelivery;
    window.volverAlGridDelivery = volverAlGridDelivery;
    window.agregarFilaDeliveryActual = agregarFilaDeliveryActual;
    window.enviarACocinaDelivery = enviarACocinaDelivery;

    // pagos (si existe UI)
    window.agregarMetodoPagoDelivery = agregarMetodoPagoDelivery;

    // =====================================================
    // 📦 ESCUCHAR CAMBIOS DE PRODUCTOS (HOT-RELOAD)
    // =====================================================

    // 🖥️ Electron
    if (window.electronAPI && typeof window.electronAPI.onProductosCambiados === "function") {
      window.electronAPI.onProductosCambiados(async () => {
        try {
          console.log("📦 productos-cambiados (Electron) [DELIVERY]");

          await cargarProductosVenta();
          construirSubmenusProductosVenta();

          const cont = document.getElementById("delivery-container");
          if (cont && cont.style.display === "block") {
            reconstruirFormularioDelivery();
          }

        } catch (err) {
          console.error("❌ Error recargando productos (DELIVERY Electron):", err);
        }
      });
    }

    // 🌐 Web (Socket)
    if (window.socket) {
      window.socket.on("productos-cambiados", async () => {
        try {
          console.log("📦 productos-cambiados (Web) [DELIVERY]");

          await cargarProductosVenta();
          construirSubmenusProductosVenta();

          const cont = document.getElementById("delivery-container");
          if (cont && cont.style.display === "block") {
            reconstruirFormularioDelivery();
          }

        } catch (err) {
          console.error("❌ Error recargando productos (DELIVERY Web):", err);
        }
      });
    }

    LOGD("✅ INIT OK");

  } catch (e) {
    ERRD("❌ INIT FALLÓ:", e);
  }
});
// =====================================================
// 📤 ENVIAR DELIVERY AL CIERRE (IGUAL QUE MESAS)
// =====================================================
async function enviarDeliveryActual() {
  const numero = DeliveryState.deliveryActual;

  if (!numero) {
    alert("No hay delivery seleccionado");
    return;
  }

  if (!Array.isArray(DeliveryState.pedidos) || DeliveryState.pedidos.length === 0) {
    alert("No hay pedidos para enviar al cierre");
    return;
  }

  // =====================================================
  // 🧮 TOTAL DELIVERY
  // =====================================================
  let totalDelivery = 0;
  DeliveryState.pedidos.forEach(p => {
    totalDelivery +=
      Number(p.precioUnit || 0) * Number(p.cantidades?.total || 0);
  });

  // =====================================================
  // 💰 TOTAL PAGOS
  // =====================================================
  let totalPagos = 0;
  (DeliveryState.pagos || []).forEach(p => {
    totalPagos += Number(p.monto || 0);
  });

  // =====================================================
  // ❌ VALIDACIÓN PAGOS
  // =====================================================
  if (totalPagos < totalDelivery) {
    alert(
      `Pagos insuficientes\n\n` +
      `Total: ${formatearGs(totalDelivery)}\n` +
      `Pagado: ${formatearGs(totalPagos)}`
    );
    return;
  }

  // =====================================================
  // 📦 PAYLOAD (CLAVE: NUMERO TEXTO)
  // =====================================================
  const payload = {
    // 🔴 CLAVE ABSOLUTA:
    // el cierre clasifica por TEXTO, no por tipo
    numero: `delivery ${numero}`,

    tipo: "delivery", // queda por claridad futura

    items: DeliveryState.pedidos.map(p => ({
      consumicion: p.producto,
      cantidad: Number(p.cantidades?.total || 0),
      agregados: Array.isArray(p.agregados) ? [...p.agregados] : [],
      total: Number(p.precioUnit || 0) * Number(p.cantidades?.total || 0)
    })),

    pagos: (DeliveryState.pagos || []).map(p => ({
      metodo: String(p.metodo || "Sin definir"),
      monto: Number(p.monto || 0)
    })),

    total: totalDelivery,

    usuario:
      typeof window.currentUser === "string"
        ? window.currentUser
        : (window.currentUser?.nombre || window.currentUser?.email || "")
  };

  console.log("📤 enviarDeliveryActual payload:", payload);

  // =====================================================
  // 🟣 ENVIAR AL CIERRE
  // =====================================================
  if (!window.electronAPI?.enviarCierreDelivery) {
    console.error("❌ electronAPI.enviarCierreDelivery NO existe");
    alert("No existe conexión con cierre de caja");
    return;
  }

  window.electronAPI.enviarCierreDelivery(
    JSON.parse(JSON.stringify(payload)) // IPC SAFE
  );

  // =====================================================
  // 🧹 LIMPIAR DELIVERY ACTIVO (BACKEND)
  // =====================================================
  if (window.electronAPI?.cerrarDeliveryActivo) {
    try {
      await window.electronAPI.cerrarDeliveryActivo(numero);
    } catch (e) {
      console.warn("⚠️ No se pudo cerrar delivery activo:", e);
    }
  }

  // =====================================================
  // 🧹 LIMPIAR FRONTEND
  // =====================================================
  DeliveryState.deliveryActual = null;
  DeliveryState.pedidos = [];
  DeliveryState.pagos = [];

  const lista = document.getElementById("lista-pedidos-delivery");
  if (lista) lista.innerHTML = "";

  const total = document.getElementById("total-delivery");
  if (total) total.textContent = "Gs 0";

  volverAlGridDelivery();

  console.log("✅ Delivery enviado al cierre correctamente");
}
// =====================================================
// 🖨️ IMPRIMIR DELIVERY — FUNCIÓN REAL (MODELO NUEVO)
// =====================================================
// =====================================================
// 🖨️ IMPRIMIR DELIVERY — FUNCIÓN REAL (CORREGIDA)
// =====================================================
function imprimirDeliveryDesdeModelo() {
  if (!window.electronAPI?.imprimirHTMLDirecto) {
    console.error("❌ electronAPI.imprimirHTMLDirecto no existe");
    return;
  }

  const numero = DeliveryState.deliveryActual;
  if (!numero) {
    alert("No hay delivery seleccionado");
    return;
  }

  if (!Array.isArray(DeliveryState.pedidos) || DeliveryState.pedidos.length === 0) {
    alert("No hay pedidos cargados para imprimir");
    console.error("❌ DeliveryState.pedidos vacío al imprimir");
    return;
  }

  console.log("🖨️ Imprimiendo DELIVERY", {
    numero,
    pedidos: DeliveryState.pedidos
  });

  // 🧮 TOTAL DELIVERY
  let totalDelivery = 0;
  DeliveryState.pedidos.forEach(p => {
    totalDelivery +=
      Number(p.precioUnit || 0) * Number(p.cantidades?.total || 0);
  });

  const deliveryParaTicket = {
    numero: `DELIVERY ${numero}`,
    hora: new Date().toLocaleTimeString("es-ES"),
    totalMesa: `${totalDelivery.toLocaleString("es-ES")} Gs`,
    items: DeliveryState.pedidos.map(p => ({
      cantidad: Number(p.cantidades?.total || 0),
      consumicion: p.producto,
      agregados: Array.isArray(p.agregados) ? [...p.agregados] : [],
      total:
        (Number(p.precioUnit || 0) *
          Number(p.cantidades?.total || 0)
        ).toLocaleString("es-ES") + " Gs"
    }))
  };

  const html = generarTicketHTML_Gestor(deliveryParaTicket);

  window.electronAPI
    .imprimirHTMLDirecto(html)
    .then(res => {
      if (res?.ok) {
        console.log("🟢 Ticket DELIVERY impreso correctamente");
      } else {
        console.error("❌ Error impresión delivery:", res?.error);
        alert("Error al imprimir delivery");
      }
    })
    .catch(err => {
      console.error("❌ Excepción impresión delivery:", err);
      alert("Error al imprimir delivery");
    });
}

// =====================================================
// 🖨️ IMPRIMIR DELIVERY — FUNCIÓN PUENTE (CORREGIDA)
// =====================================================


// =====================================================
// 🧾 HTML TICKET — DELIVERY / MESAS (COMPARTIDO)
// =====================================================
function generarTicketHTML_Gestor(mesa) {
  const fecha = new Date().toLocaleString("es-ES");

  let itemsHTML = "";

  mesa.items.forEach(it => {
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
        ¡Gracias por su compra!
      </div>
    </body>
  </html>
  `;
}

// =====================================================
// 🖨️ IMPRIMIR DELIVERY — FUNCIÓN PUENTE (HTML)
// =====================================================
function imprimirDeliveryActual() {
  imprimirDeliveryDesdeModelo();
}
// =====================================================
// 🖨️ IMPRIMIR PEDIDO DELIVERY (COCINA) — MISMA LÓGICA QUE MESAS
// =====================================================
async function imprimirPedidoDeliveryActual() {
  try {
    if (!DeliveryState.deliveryActual) return;

    const numeroDelivery = Number(DeliveryState.deliveryActual);

    // 🖥️ ELECTRON
    if (window.electronAPI) {

      const activos = await window.electronAPI.obtenerDeliveryActivos();
      const delivery = (activos || []).find(d => Number(d.numero) === numeroDelivery);
      if (!delivery) return;

      const html = generarHTMLPedidoDelivery(delivery);
      if (!html) return;

      const resultado = await window.electronAPI.imprimirHTMLDirecto(html);
      if (!resultado?.ok) return;

      // marcar enviados (igual que mesas)
      delivery.filas.forEach(f => {
        if (
          f.cantidades &&
          Number(f.cantidades.total) > Number(f.cantidades.enviadas || 0)
        ) {
          f.cantidades.enviadas = f.cantidades.total;
          f.estado = "Enviado";
        }
      });

      await window.electronAPI.guardarDeliveryActivo({
        numero: delivery.numero,
        filas: delivery.filas,
        pagos: delivery.pagos,
        usuario: delivery.usuario
      });

    }

    // 🌐 WEB (si en algún momento imprimís desde web)
    else if (window.socket) {
      window.socket.emit("imprimir-pedido-delivery", numeroDelivery);
    }

  } catch (err) {
    console.error("❌ Error imprimirPedidoDeliveryActual:", err);
  }
}

// =====================================================
// 🧾 HTML PEDIDO DELIVERY (COCINA) — MISMO FORMATO QUE MESAS
// =====================================================
function generarHTMLPedidoDelivery(delivery) {
  const fecha = new Date().toLocaleString("es-ES");

  const filas = delivery.filas || [];

  // 🔎 Solo pendientes
  const pendientes = filas.filter(f =>
    f.cantidades &&
    Number(f.cantidades.total) > Number(f.cantidades.enviadas || 0)
  );

  if (pendientes.length === 0) {
    return null;
  }

  // 🔢 Número de pedido real (mismo criterio que mesas)
  const yaSeImprimio = filas.some(f =>
    Number(f.cantidades?.enviadas || 0) > 0
  );

  const numeroPedido = yaSeImprimio ? 2 : 1;

  let itemsHTML = "";

  pendientes.forEach(f => {
    const cantidadPendiente =
      Number(f.cantidades.total) - Number(f.cantidades.enviadas || 0);

    itemsHTML += `
      <div style="margin-bottom:6px; text-align:left;">
        <div>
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
      <div style="font-size: 20px; font-weight: bold;">
        PEDIDO ${numeroPedido}
      </div>

      <br>

      <strong>Delivery ${delivery.numero}</strong><br>
      ${fecha}

      <hr>

      <div style="margin-top: 8px; text-align:left;">
        ${itemsHTML}
      </div>

      <hr>
    </body>
  </html>
  `;
}

// 🔓 EXPORT PARA EL BOTÓN HTML
window.imprimirPedidoDeliveryActual = imprimirPedidoDeliveryActual;
// 🔓 EXPORT GLOBAL (para onclick HTML)
window.imprimirDeliveryDesdeModelo = imprimirDeliveryDesdeModelo;
window.imprimirDeliveryActual = imprimirDeliveryActual;

// =====================================================
// 🌐 EXPORTS (por si tu HTML llama directo sin esperar INIT)
// =====================================================
window.crearGridDelivery = crearGridDelivery;
window.abrirDelivery = abrirDelivery;
window.volverAlGridDelivery = volverAlGridDelivery;
window.agregarFilaDeliveryActual = agregarFilaDeliveryActual;
window.enviarACocinaDelivery = enviarACocinaDelivery;
window.agregarMetodoPagoDelivery = agregarMetodoPagoDelivery;

// =====================================================
// ✅ FIN — deliveryUI.js corregido
// - FIX PRINCIPAL: agregados dinámicos con mi-select acordeón
// - FIX LECTURA: producto desde ".td-cons .mi-select"
// - FIX PERSISTENCIA: guardarDeliveryEnMongo incluye pagos
// =====================================================
















