const { contextBridge, ipcRenderer } = require("electron");

console.log("🔥 PRELOAD CREPPY STOCK CARGADO");

// ===============================
// 📦 API EXPUESTA AL RENDERER
// ===============================

contextBridge.exposeInMainWorld("stockAPI", {
  // =====================================================
  // 📦 INSUMOS
  // =====================================================

  listarInsumos: () => {
    console.log("📋 PRELOAD → listarInsumos()");
    return ipcRenderer.invoke("listar-insumos");
  },

  crearInsumo: (data) => {
    console.log("➕ PRELOAD → crearInsumo:", data);
    return ipcRenderer.invoke("crear-insumo", data);
  },

  editarInsumo: (id, data) => {
    console.log("✏️ PRELOAD → editarInsumo");
    console.log("   id:", id);
    console.log("   data:", data);
    return ipcRenderer.invoke("editar-insumo", id, data);
  },

  eliminarInsumo: (id) => {
    console.log("🗑️ PRELOAD → eliminarInsumo");
    return ipcRenderer.invoke("eliminar-insumo", id);
  },

  // =====================================================
  // 🧾 PRODUCTOS
  // =====================================================

  listarProductos: () => {
    console.log("📋 PRELOAD → listarProductos()");
    return ipcRenderer.invoke("listar-productos");
  },

  crearProducto: (data) => {
    console.log("➕ PRELOAD → crearProducto");
    return ipcRenderer.invoke("crear-producto", data);
  },

  editarProducto: (id, data) => {
    console.log("✏️ PRELOAD → editarProducto");
    return ipcRenderer.invoke("editar-producto", id, data);
  },

  eliminarProducto: (id) => {
    console.log("🗑️ PRELOAD → eliminarProducto");
    return ipcRenderer.invoke("eliminar-producto", id);
  },

  // =====================================================
  // 📦 INVENTARIO / STOCK REAL
  // =====================================================

  crearCompraInsumo: (data) => {
    console.log("➕ PRELOAD → crearCompraInsumo");
    return ipcRenderer.invoke("crear-compra-insumo", data);
  },

  listarStockReal: () => {
    console.log("📋 PRELOAD → listarStockReal()");
    return ipcRenderer.invoke("listar-stock-real");
  },

  descontarStockPorConsumo: (consumos) => {
    console.log("➖ PRELOAD → descontarStockPorConsumo");
    return ipcRenderer.invoke("descontar-stock-por-consumo", consumos);
  },

  // =====================================================
  // 📉 CONSUMO DE INSUMOS (POR MES)
  // =====================================================

  listarConsumoInsumosPorMes: () => {
    console.log("📉 PRELOAD → listarConsumoInsumosPorMes()");
    return ipcRenderer.invoke("listar-consumo-insumos-por-mes");
  },

  // =====================================================
  // 📈 ESTADÍSTICAS
  // =====================================================

  leerCierres: () => {
    console.log("📈 PRELOAD → leerCierres()");
    return ipcRenderer.invoke("estadisticas-leer-cierres");
  },

  leerProductosEstadisticas: () => {
    console.log("📈 PRELOAD → leerProductosEstadisticas()");
    return ipcRenderer.invoke("estadisticas-leer-productos");
  }
});
