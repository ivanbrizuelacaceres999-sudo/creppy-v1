// =====================================================
// 🧩 PRELOAD.JS — puente seguro entre frontend y Electron
// =====================================================
const { contextBridge, ipcRenderer } = require("electron");

console.log("🧩 PRELOAD INICIADO");




// =====================================================
// 🔐 API SEGURA PARA EL FRONTEND
// =====================================================
contextBridge.exposeInMainWorld("electronAPI", {


  // =====================================================
  // 🌐 RED — IP ACTUALIZADA
  // =====================================================
  onIPActualizada: (callback) => {
    ipcRenderer.removeAllListeners("ip-actualizada");
    ipcRenderer.on("ip-actualizada", (_e, ip) => callback(ip));
  },
  // ✅ AGREGA ESTA LÍNEA:
 // En tu preload.js, línea 24:
buscarIP: () => ipcRenderer.invoke("pedir-ip"),
  // ==================== LOGIN ====================
  login: (username, password) =>
    ipcRenderer.invoke("login", username, password),

  // ==================== USUARIOS ====================
  obtenerUsuarios: () => ipcRenderer.invoke("obtener-usuarios"),
  agregarUsuario: (data) => ipcRenderer.invoke("agregar-usuario", data),
  eliminarUsuario: (id) => ipcRenderer.invoke("eliminar-usuario", id),
  editarUsuario: (data) => ipcRenderer.invoke("editar-usuario", data),

  // ==================== STOCK — RECETAS ====================
  guardarReceta: (data) => ipcRenderer.invoke("guardar-receta", data),
  obtenerRecetas: () => ipcRenderer.invoke("obtener-recetas"),
  obtenerRecetaPorID: (id) => ipcRenderer.invoke("obtener-receta-id", id),
  editarReceta: (data) => ipcRenderer.invoke("editar-receta", data),

  // ==================== STOCK — INSUMOS ====================
  guardarInsumo: (data) => ipcRenderer.invoke("guardar-insumo", data),
  obtenerInsumos: () => ipcRenderer.invoke("obtener-insumos"),
  obtenerInsumoPorID: (id) => ipcRenderer.invoke("obtener-insumo-id", id),
  editarInsumo: (data) => ipcRenderer.invoke("editar-insumo", data),
  eliminarInsumo: (id) => ipcRenderer.invoke("eliminar-insumo", id),

  // ==================== PRODUCTOS (VENTA) ====================
  listarProductosVenta: () =>
    ipcRenderer.invoke("listar-productos-venta"),

  // =====================================================
  // 🍳 COCINA — MODELO NUEVO (MESA / DELIVERY)
  // =====================================================
  cocinaRecibirPedido: (payload) =>
    ipcRenderer.invoke("cocina-recibir-pedido", payload),

  obtenerPedidosCocina: () =>
    ipcRenderer.invoke("obtener-pedidos-cocina"),

  cocinaPedidoListo: (payload) =>
    ipcRenderer.invoke("cocina-pedido-listo", payload),

  cocinaItemEntregado: (payload) =>
    ipcRenderer.invoke("cocina-item-entregado", payload),

  cocinaAgregarComentario: (payload) =>
    ipcRenderer.invoke("cocina-agregar-comentario", payload),

  onCocinaActualizada: (callback) => {
    ipcRenderer.on("cocina-actualizada", () => callback());
  },

  // =====================================================
  // 🟩 MESAS — MODELO NUEVO
  // =====================================================
  obtenerMesas: () =>
    ipcRenderer.invoke("obtener-mesas"),

  guardarMesaActiva: (data) =>
    ipcRenderer.invoke("guardar-mesa-activa", data),

  eliminarPedidoMesa: (data) =>
    ipcRenderer.invoke("eliminar-pedido-mesa", data),

  cerrarMesaActiva: (numeroMesa) =>
    ipcRenderer.invoke("cerrar-mesa-activa", numeroMesa),

  onMesasCambiadas: (callback) => {
    ipcRenderer.on("mesas-cambiadas", () => callback());

  },
    // =====================================================
  // 📦 PRODUCTOS — CAMBIOS EN CALIENTE (DESDE STOCK)
  // =====================================================
  onProductosCambiados: (callback) => {
    ipcRenderer.on("productos-cambiados", () => callback());
  },
  // =====================================================
// 🖨️ ESCUCHAR IMPRESIÓN DESDE WEB
// =====================================================
onImprimirPedidoDesdeWeb: (callback) => {
  ipcRenderer.on("imprimir-pedido-desde-web", (_e, mesa) => {
    callback(mesa);
  });
},

  // =====================================================
  // 🛵 DELIVERY — MODELO NUEVO (CLON DE MESAS)
  // =====================================================
  obtenerDelivery: () =>
    ipcRenderer.invoke("obtener-delivery"),

  obtenerDeliveryActivos: () =>
    ipcRenderer.invoke("obtener-delivery-activos"),

  guardarDeliveryActivo: (data) =>
    ipcRenderer.invoke("guardar-delivery-activo", data),

  cerrarDelivery: (numeroDelivery) =>
    ipcRenderer.invoke("cerrar-delivery", numeroDelivery),

  cerrarDeliveryActivo: (numeroDelivery) =>
    ipcRenderer.invoke("cerrar-delivery", numeroDelivery),

  // =====================================================
  // 🧾 CIERRE DE CAJA
  // =====================================================
  enviarCierreMesa: (data) =>
    ipcRenderer.send("enviar-cierre-mesa", data),

  // ✅ NUEVO: guardar mesa en cierre activo (vía invoke/handle)
  guardarMesaEnCierreActivo: (data) =>
    ipcRenderer.invoke("guardar-mesa-en-cierre-activo", data),

  // =====================================================
  // 🛵 DELIVERY → CIERRE
  // =====================================================
  enviarCierreDelivery: (data) =>
    ipcRenderer.send("enviar-cierre-delivery", data),

  cerrarMesaDesdeMonitor: (numeroMesa) =>
    ipcRenderer.send("cerrar-mesa-desde-monitor", numeroMesa),

  onNuevaMesaCierre: (callback) => {
    ipcRenderer.on("nueva-mesa-cierre", (_e, mesa) => callback(mesa));
  },

  onNuevaReservaCierre: (callback) => {
    ipcRenderer.on("nueva-reserva-cierre", (_e, data) => callback(data));
  },

  obtenerCierres: () =>
    ipcRenderer.invoke("obtener-cierres"),

  guardarCajaInicial: (datos) =>
    ipcRenderer.invoke("guardar-caja-inicial", datos),

  guardarRetiro: (datos) =>
    ipcRenderer.invoke("guardar-retiro", datos),

  cerrarCajaDia: (resumen) =>
    ipcRenderer.invoke("cerrar-caja-dia", resumen),

  obtenerCierreDelDia: (fecha) =>
    ipcRenderer.invoke("obtener-cierre-del-dia", fecha),

  obtenerCierrePorFecha: (fecha) =>
    ipcRenderer.invoke("obtener-cierre-dia", fecha),

  obtenerFechasCierres: () =>
    ipcRenderer.invoke("obtener-fechas-cierres"),

  onCajaCerrada: (callback) => {
    ipcRenderer.on("caja-cerrada", (_e, data) => callback(data));
  },

  // =====================================================
  // 🖨️ IMPRESIÓN DIRECTA HTML
  // =====================================================
  imprimirHTMLDirecto: async (html) => {
    try {
      return await ipcRenderer.invoke("imprimirHTMLDirecto", html);
    } catch (err) {
      console.error("❌ Error IPC imprimirHTMLDirecto:", err);
      return { ok: false, error: err.message };
    }
  },

  // =====================================================
  // 🧯 COMPATIBILIDAD GENERAL (NO TOCAR)
  // =====================================================
  getMesasActivas: () =>
    ipcRenderer.invoke("obtener-mesas"),

  // 📅 RESERVAS (SYNC REAL CON MONGO)
  obtenerReservas: () =>
    ipcRenderer.invoke("obtenerReservas"),
  agregarReserva: (data) =>
    ipcRenderer.invoke("agregarReserva", data),
  eliminarReserva: (id) =>
    ipcRenderer.invoke("eliminarReserva", id),
  marcarReservaPagada: (id) =>
    ipcRenderer.invoke("marcarReservaPagada", id),

});

// =====================================================
// 🌐 LOGIN WEB (SE MANTIENE)
// =====================================================
contextBridge.exposeInMainWorld("electronLoginWeb", async (usuario, clave) => {
  try {
    const res = await fetch("http://localhost:3000/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: usuario, password: clave }),
    });

    return await res.json();
  } catch (err) {
    console.error("❌ Error login web:", err);
    return { success: false, error: "No se pudo conectar al servidor." };
  }
});

console.log("🧩 PRELOAD FINALIZADO — TODO OK");
