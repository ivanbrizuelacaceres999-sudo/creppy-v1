// =====================================================
// 🍳 COCINA.JS — MEMORIA ÚNICA (MongoDB)
// ✅ Web + Electron ven exactamente lo mismo
// ✅ Socket / IPC = solo notificación (refresh)
// ✅ Submenú: Activos / Entregados
// ✅ Botón "Listo" por item (reemplaza la ✕)
// ✅ Botones: "Pedido listo" + "Entregar todo"
// ✅ Comentarios dentro de cada pedido
// ✅ Orden NO cambia: Pedido 1,2,3... (se asigna 1 vez y queda fijo)
// =====================================================

console.log("🔥 COCINA.JS sincronizada cargada (v2)");

let pedidosActuales = [];
let cocinaTab = "activos"; // "activos" | "entregados"
const isElectron = typeof window.electronAPI !== "undefined";


// =====================================================
// 🎨 CSS INYECTADO (para no depender de otro .css)
// =====================================================


// =====================================================
// 🔢 NUMERACIÓN FIJA (Pedido 1..N) — no cambia de orden
// - Guardamos un "mapa" en localStorage: keyDoc -> numero
// - Así el pedido "Mesa 9" siempre será el mismo número en esa PC
// =====================================================
const LS_MAP_KEY = "creppy_cocina_seq_map_v1";
const LS_NEXT_KEY = "creppy_cocina_seq_next_v1";

function cargarSeqMap() {
  try {
    return JSON.parse(localStorage.getItem(LS_MAP_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
function guardarSeqMap(map) {
  try {
    localStorage.setItem(LS_MAP_KEY, JSON.stringify(map || {}));
  } catch {}
}
function getNextSeq() {
  const n = Number(localStorage.getItem(LS_NEXT_KEY) || "1");
  return Number.isFinite(n) && n > 0 ? n : 1;
}
function setNextSeq(n) {
  try {
    localStorage.setItem(LS_NEXT_KEY, String(n));
  } catch {}
}
// Key pedido
// =====================================================
// 🔢 NUMERACIÓN FIJA — BASADA SOLO EN _id (CORRECTO)
// =====================================================
function keyPedido(p) {
  if (!p || !p._id) {
    // fallback extremo (no debería pasar)
    return `pedido-fallback-${Date.now()}-${Math.random()}`;
  }
  return `mongo:${String(p._id)}`;
}

function numeroPedidoFijo(p) {
  const map = cargarSeqMap();
  const k = keyPedido(p);

  if (!map[k]) {
    const next = getNextSeq();
    map[k] = next;
    guardarSeqMap(map);
    setNextSeq(next + 1);
  }
  return map[k];
}



// =====================================================
// 🧠 ESPERAR DOM
// =====================================================
(function esperarDOM() {
  const cont = document.getElementById("pedidos-container");
  if (!cont) return setTimeout(esperarDOM, 50);
  initCocina(cont);
})();

// =====================================================
// 🚀 INIT
// =====================================================
async function initCocina(contenedor) {
  

  // 🔥 render inicial SIEMPRE
  await cargarDesdeMemoria();
  renderizar(contenedor);

  // 🔔 refresh automático
  engancharNotificaciones(contenedor);
}

// =====================================================
// 📥 CARGAR DESDE MEMORIA (Mongo)
// =====================================================
async function cargarDesdeMemoria() {
  try {
    if (isElectron) {
      pedidosActuales = await window.electronAPI.obtenerPedidosCocina();
    } else {
      const res = await fetch("/cocina/pedidos");
      pedidosActuales = await res.json();
    }
    if (!Array.isArray(pedidosActuales)) pedidosActuales = [];
  } catch (e) {
    console.error("❌ Error cargando cocina:", e);
    pedidosActuales = [];
  }
}

// =====================================================
// 🔔 NOTIFICACIONES (REFRESH AUTOMÁTICO)
// =====================================================
function engancharNotificaciones(contenedor) {
  if (isElectron) {
    window.electronAPI.onCocinaActualizada(async () => {
      await cargarDesdeMemoria();
      renderizar(contenedor);
    });
    return;
  }

  // 🌐 WEB — esperar a que el socket exista
  (function esperarSocket() {
    if (!window.socket) return setTimeout(esperarSocket, 50);

    const socket = window.socket;
    console.log("🔌 Cocina web conectada al socket");

    socket.on("cocina-actualizada", async () => {
      console.log("📥 cocina-actualizada (WEB)");
      await cargarDesdeMemoria();
      renderizar(contenedor);
    });
  })();
}

// =====================================================
// 🧮 HELPERS DE ESTADO
// =====================================================
// =====================================================
// 🧮 ESTADO REAL DEL PEDIDO (CORREGIDO)
// =====================================================
function tienePendientes(pedido) {
  if (!pedido) return false;

  // si el pedido fue marcado como listo, NO tiene pendientes
  if (pedido.listo) return false;

  const items = Array.isArray(pedido.items) ? pedido.items : [];
  return items.some(i => !i?.entregado);
}


function contarPendientes(pedido) {
  const items = Array.isArray(pedido?.items) ? pedido.items : [];
  return items.filter(i => !i?.entregado).length;
}
function contarEntregados(pedido) {
  const items = Array.isArray(pedido?.items) ? pedido.items : [];
  return items.filter(i => !!i?.entregado).length;
}
function fmtTituloRef(pedido) {
  const ref = String(pedido?.referencia ?? "");

  if (pedido?.tipo === "delivery") {
    return `🚚 DELIVERY ${ref}`;
  }

  // default: mesa
  return `🍽️ MESA ${ref}`;
}


// =====================================================
// 🧩 UI: TABS (Activos / Entregados)
// =====================================================
function crearTabs(contenedor, cantActivos, cantEntregados) {
  const tabs = document.createElement("div");
  tabs.className = "cocina-tabs";

  const b1 = document.createElement("button");
  b1.className = "cocina-tab-btn" + (cocinaTab === "activos" ? " active" : "");
  b1.textContent = "🟢 Pedidos activos";
  const badge1 = document.createElement("span");
  badge1.className = "cocina-badge";
  badge1.textContent = String(cantActivos);
  b1.appendChild(badge1);

  b1.onclick = () => {
    cocinaTab = "activos";
    renderizar(contenedor);
  };

  const b2 = document.createElement("button");
  b2.className = "cocina-tab-btn" + (cocinaTab === "entregados" ? " active" : "");
  b2.textContent = "📦 Pedidos entregados";
  const badge2 = document.createElement("span");
  badge2.className = "cocina-badge";
  badge2.textContent = String(cantEntregados);
  b2.appendChild(badge2);

  b2.onclick = () => {
    cocinaTab = "entregados";
    renderizar(contenedor);
  };

  tabs.append(b1, b2);
  return tabs;
}

// =====================================================
// 🎨 RENDER PRINCIPAL (NO cambia el orden nunca)
// - Orden: por "número fijo" (Pedido 1,2,3...)
// =====================================================
function renderizar(contenedor) {
  
  contenedor.innerHTML = "";

  // 1) Normalizar + asignar números fijos
  const lista = (Array.isArray(pedidosActuales) ? pedidosActuales : [])
    .map(p => ({ ...p, __seq: numeroPedidoFijo(p) }))
    .sort((a, b) => (a.__seq || 0) - (b.__seq || 0));

  // 2) Separar activos vs entregados
  const activos = lista.filter(p => tienePendientes(p));
  const entregados = lista.filter(p => !tienePendientes(p));

  // 3) Tabs
  contenedor.appendChild(crearTabs(contenedor, activos.length, entregados.length));
  const aMostrar = cocinaTab === "activos" ? activos : entregados;

  // ⚠️ FIX CLAVE: NO usar innerHTML += después de appendChild
  if (!aMostrar.length) {
    const msg = document.createElement("p");
    msg.className = "sin-pedidos";
    msg.textContent =
      cocinaTab === "activos"
        ? "No hay pedidos activos 🍽️"
        : "No hay pedidos entregados 📦";
    contenedor.appendChild(msg);
  }

  // 4) Render cards
  aMostrar.forEach((pedido) => {
    const card = document.createElement("div");
    card.className = "pedido";
    if (pedido.listo) card.classList.add("pedido-listo");

    // =========================
    // 🧾 TITULOS
    // =========================
    const h1 = document.createElement("h1");
    h1.textContent = `Pedido ${pedido.__seq}`;

    const h2 = document.createElement("h2");
    h2.textContent = fmtTituloRef(pedido);

    const resumen = document.createElement("div");
    resumen.style.marginTop = "8px";
    resumen.style.opacity = ".85";
    resumen.style.fontWeight = "800";
    resumen.textContent =
      cocinaTab === "activos"
        ? `Pendientes: ${contarPendientes(pedido)} • Entregados: ${contarEntregados(pedido)}`
        : `Entregados: ${contarEntregados(pedido)}`;

    card.append(h1, h2, resumen);

    // =========================
    // 🍽️ ITEMS
    // =========================
    const ul = document.createElement("ul");
    ul.className = "cocina-items";

    const items = Array.isArray(pedido.items) ? pedido.items : [];
    const itemsFiltrados =
      cocinaTab === "activos"
        ? items.filter(i => !i.entregado)
        : items;

    itemsFiltrados.forEach((i) => {
      const li = document.createElement("li");
      li.className = "cocina-item";
      if (i.entregado) li.classList.add("item-entregado");

      const top = document.createElement("div");
      top.className = "cocina-item-top";

      const txt = document.createElement("div");
      txt.className = "cocina-item-text";
      txt.textContent = `${Number(i.cantidad || 0)}x ${String(i.consumicion || "")}`;

      const accionesItem = document.createElement("div");
      accionesItem.className = "cocina-item-actions";

      const btnListoItem = document.createElement("button");
      btnListoItem.className = "btn-item-listo";
      btnListoItem.textContent = i.entregado ? "✔ Entregado" : "✅ Listo";
      btnListoItem.disabled = cocinaTab === "entregados" || i.entregado;

      btnListoItem.onclick = async (e) => {
        e.stopPropagation();

        // feedback UI inmediato
        li.classList.add("item-entregado");

        await marcarItemEntregado(pedido, i);

        // 🔑 FIX CLAVE:
        // si ya no quedan pendientes → pedido listo
        const quedanPendientes = pedido.items
          .filter(x => x !== i)
          .some(x => !x.entregado);

        if (!quedanPendientes) {
          await marcarPedidoListo(pedido);
        }

        await cargarDesdeMemoria();
        renderizar(contenedor);
      };

      accionesItem.appendChild(btnListoItem);
      top.append(txt, accionesItem);
      li.appendChild(top);

      // Agregados
      if (Array.isArray(i.agregados) && i.agregados.length) {
        const ulAg = document.createElement("ul");
        ulAg.className = "agregados-cocina";
        i.agregados.forEach((a) => {
          const liAg = document.createElement("li");
          liAg.textContent = `➕ ${a}`;
          ulAg.appendChild(liAg);
        });
        li.appendChild(ulAg);
      }

      ul.appendChild(li);
    });

    card.appendChild(ul);

    // =========================
    // 💬 COMENTARIOS (SIN TOCAR)
    // =========================
    const boxCom = document.createElement("div");
    boxCom.className = "comentarios-box";

    const tCom = document.createElement("p");
    tCom.className = "comentarios-titulo";
    tCom.textContent = "💬 Comentarios";
    boxCom.appendChild(tCom);

    const comentarios = Array.isArray(pedido.comentarios) ? pedido.comentarios : [];
    if (!comentarios.length) {
      const none = document.createElement("div");
      none.style.opacity = ".70";
      none.textContent = "Sin comentarios";
      boxCom.appendChild(none);
    } else {
      comentarios.forEach((c) => {
        const div = document.createElement("div");
        div.className = "comentario-item";

        const meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = c.fecha
          ? `${c.usuario || "Cocina"} • ${new Date(c.fecha).toLocaleString("es-PY")}`
          : (c.usuario || "Cocina");

        const body = document.createElement("div");
        body.textContent = c.comentario || "";

        div.append(meta, body);
        boxCom.appendChild(div);
      });
    }

    const form = document.createElement("div");
    form.className = "comentario-form";

    const input = document.createElement("input");
    input.className = "comentario-input";
    input.placeholder = "Escribir comentario…";

    const btnAdd = document.createElement("button");
    btnAdd.className = "btn-cocina";
    btnAdd.textContent = "➕ Agregar";

    btnAdd.onclick = async (e) => {
      e.stopPropagation();
      const txt = (input.value || "").trim();
      if (!txt) return;

      await agregarComentario(pedido, txt);
      input.value = "";
      await cargarDesdeMemoria();
      renderizar(contenedor);
    };

    form.append(input, btnAdd);
    boxCom.appendChild(form);
    card.appendChild(boxCom);

    // =========================
    // 🎛️ ÚNICO BOTÓN GRANDE
    // =========================
    if (cocinaTab === "activos") {
      const btnTodo = document.createElement("button");
      btnTodo.className = "btn-cocina";
      btnTodo.textContent = "📦 Marcar todos los pedidos listos";

      btnTodo.onclick = async () => {
        for (const it of pedido.items.filter(x => !x.entregado)) {
          await marcarItemEntregado(pedido, it);
        }
        await marcarPedidoListo(pedido);
        await cargarDesdeMemoria();
        cocinaTab = "entregados";
        renderizar(contenedor);
      };

      card.appendChild(btnTodo);
    }

    contenedor.appendChild(card);
  });
}




// =====================================================
// 🔧 ACCIONES (Mongo)
// =====================================================
// =====================================================
// 🔧 MARCAR PEDIDO LISTO (UNIFICADO POR _id)
// =====================================================
async function marcarPedidoListo(pedido) {
  if (!pedido || !pedido._id) return;

  const payload = { pedidoId: pedido._id };

  try {
    if (isElectron) {
      await window.electronAPI.cocinaPedidoListo(payload);
    } else {
      await fetch("/cocina/pedido-listo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    }
  } catch (e) {
    console.error("❌ marcarPedidoListo", e);
  }
}

// =====================================================
// 🔧 MARCAR ITEM ENTREGADO (UNIFICADO POR _id)
// =====================================================
async function marcarItemEntregado(pedido, item) {
  if (!pedido || !pedido._id || !item) return;

  const payload = {
    pedidoId: pedido._id,
    consumicion: item.consumicion,
    agregados: item.agregados || []
  };

  try {
    if (isElectron) {
      await window.electronAPI.cocinaItemEntregado(payload);
    } else {
      await fetch("/cocina/item-entregado", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    }
  } catch (e) {
    console.error("❌ marcarItemEntregado", e);
  }
}





// =====================================================
// 💬 COMENTARIOS (robusto para WEB: intenta rutas comunes)
// - Electron: ipc cocina-agregar-comentario
// - Web: intenta /cocina/agregar-comentario y si falla /cocina/comentario
// =====================================================
async function agregarComentario(pedido, comentario) {
  const payload = {
    tipo: pedido.tipo,
    referencia: pedido.referencia,
    usuario: (window.currentUser || "Cocina"),
    comentario
  };

  try {
    if (isElectron) {
      await window.electronAPI.cocinaAgregarComentario(payload);
      return;
    }

    // WEB: intentamos la ruta más probable
    let res = await fetch("/cocina/agregar-comentario", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    // si no existe esa ruta, probamos otra
    if (!res.ok) {
      res = await fetch("/cocina/comentario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    }

  } catch (e) {
    console.error("❌ agregarComentario", e);
  }
}
