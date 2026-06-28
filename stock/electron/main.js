const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config();
const { io } = require("socket.io-client");
const socket = io("http://localhost:3000", {
  transports: ["websocket"],
  reconnection: true
});


// ===============================
// 🔌 CONEXIÓN A MONGO
// ===============================
const MONGO_URI = "mongodb://localhost:27017/restaurante";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB conectado (Creppy Stock)");
  })
  .catch(err => {
    console.error("❌ Error MongoDB:", err);
  });

// ===============================
// 📦 MODELO INSUMO
// ===============================
// ===============================
// 📦 MODELO INSUMO (ACTUALIZADO CON STOCK)
// ===============================
const insumoSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },

    unidad: {
      type: String,
      enum: ["kg", "g", "l", "ml", "u"],
      required: true
    },

    precioUnitario: { type: Number, required: true },

    factor: { type: Number, default: 1 },

    merma: { type: Number, default: 0 }, // %

    // 🆕 INVENTARIO REAL (no rompe el alta de insumos)
    stockActual: { type: Number, default: 0 },

    // 🆕 HISTORIAL DE COMPRAS (opcional)
    compras: {
      type: [
        {
          cantidad: { type: Number, required: true },
          precio: { type: Number, default: 0 },
          fecha: { type: Date, default: Date.now }
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);

const Insumo = mongoose.model("Insumo", insumoSchema);



// ===============================
// 📦 MODELO PRODUCTO
// ===============================
// 📦 MODELO PRODUCTO (ACTUALIZADO CON COSTO REAL COMPLETO)
// ===============================
const productoSchema = new mongoose.Schema(
  {
    nombre: {
      type: String,
      required: true,
      trim: true
    },

    categoria: {
      type: String,
      required: true,
      trim: true
    },

    insumos: {
      type: [
        {
          insumoId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Insumo"
          },
          nombre: String,
          unidad: String,
          cantidad: Number,
          costo: Number
        }
      ],
      default: []
    },

    // 🔹 COSTOS DESGLOSADOS
    costoInsumos: {
      type: Number,
      default: 0
    },

    costoOperativo: {
      type: Number,
      default: 0
    },

    costoFijo: {
      type: Number,
      default: 0
    },

    costoManoObra: {
      type: Number,
      default: 0
    },

    // 🔥 COSTO TOTAL REAL (insumos + todo lo demás)
    costoTotalProduccion: {
      type: Number,
      default: 0
    },

    precioVenta: {
      type: Number,
      required: true
    },

    activo: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);


const Producto = mongoose.model("Producto", productoSchema);

// ===============================
// 🖥️ VENTANA ELECTRON
// ===============================
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(
    path.join(__dirname, "..", "renderer", "index.html")
  );
}

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ===============================
// 🔁 IPC — INSUMOS
// ===============================
ipcMain.handle("crear-insumo", async (_, data) => {
  try {
    const nuevo = new Insumo(data);
    await nuevo.save();

    return { ok: true, insumo: { ...nuevo.toObject(), _id: nuevo._id.toString() } };
  } catch (err) {
    console.error("❌ Error creando insumo:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("listar-insumos", async () => {
  try {
    const insumos = await Insumo.find({}).sort({ nombre: 1 }).lean();
    return {
      ok: true,
      insumos: insumos.map(i => ({ ...i, _id: i._id.toString() }))
    };
  } catch (err) {
    console.error("❌ Error listando insumos:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("editar-insumo", async (_, id, data) => {
  try {
    if (!id || typeof id !== "string" || id.length !== 24) {
      throw new Error("ID inválido");
    }

    const actualizado = await Insumo.findByIdAndUpdate(id, data, { new: true });
    if (!actualizado) throw new Error("Insumo no encontrado");

    return {
      ok: true,
      insumo: { ...actualizado.toObject(), _id: actualizado._id.toString() }
    };
  } catch (err) {
    console.error("❌ Error editando insumo:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("eliminar-insumo", async (_, id) => {
  if (!id || typeof id !== "string") {
    throw new Error("ID inválido");
  }

  await Insumo.findByIdAndDelete(id);
  return { ok: true };
});

// ===============================
// 🔁 IPC — PRODUCTOS
// ===============================


ipcMain.handle("listar-productos", async () => {
  try {
    const productos = await Producto.find({})
      .sort({ nombre: 1 })
      .lean();

    return {
      ok: true,
      productos: productos.map(p => ({
        ...p,
        _id: p._id.toString(),
        insumos: p.insumos.map(i => ({
          ...i,
          insumoId: i.insumoId.toString()
        }))
      }))
    };
  } catch (err) {
    console.error("❌ Error listando productos:", err);
    return { ok: false, error: err.message };
  }
});
// ===============================
// 🔁 IPC — PRODUCTOS (CON EVENTO GLOBAL)
// ===============================
function emitirProductosCambiadosGlobal() {
  // 🔔 Avisar a TODAS las ventanas Electron (Creppy principal, monitor, etc.)
  BrowserWindow.getAllWindows().forEach(w => {
    w.webContents.send("productos-cambiados");
  });

  // 🌐 (opcional) Avisar también a la web si está conectada
  if (socket && socket.connected) {
    socket.emit("productos-cambiados");
  }
}

ipcMain.handle("crear-producto", async (_, data) => {
  try {
    const producto = new Producto(data);
    await producto.save();

    // 🔔 AVISAR CAMBIO DE PRODUCTOS (Electron + Web)
    emitirProductosCambiadosGlobal();

    return {
      ok: true,
      producto: { ...producto.toObject(), _id: producto._id.toString() }
    };
  } catch (err) {
    console.error("❌ Error creando producto:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("editar-producto", async (_, id, data) => {
  try {
    if (!id || typeof id !== "string" || id.length !== 24) {
      throw new Error("ID inválido");
    }

    const actualizado = await Producto.findByIdAndUpdate(id, data, { new: true });
    if (!actualizado) throw new Error("Producto no encontrado");

    // 🔔 AVISAR CAMBIO DE PRODUCTOS (Electron + Web)
    emitirProductosCambiadosGlobal();

    return {
      ok: true,
      producto: { ...actualizado.toObject(), _id: actualizado._id.toString() }
    };
  } catch (err) {
    console.error("❌ Error editando producto:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("eliminar-producto", async (_, id) => {
  try {
    if (!id || typeof id !== "string") {
      throw new Error("ID inválido");
    }

    await Producto.findByIdAndDelete(id);

    // 🔔 AVISAR CAMBIO DE PRODUCTOS (Electron + Web)
    emitirProductosCambiadosGlobal();

    return { ok: true };
  } catch (err) {
    console.error("❌ Error eliminando producto:", err);
    return { ok: false, error: err.message };
  }
});




// insumos inventario 
ipcMain.handle("crear-compra-insumo", async (_, data) => {
  try {
    const { insumoId, cantidad, precio } = data;

    if (!insumoId || !cantidad || cantidad <= 0) {
      throw new Error("Datos de compra inválidos");
    }

    const insumo = await Insumo.findById(insumoId);
    if (!insumo) throw new Error("Insumo no encontrado");

    // ➕ sumar al stock
    insumo.stockActual += Number(cantidad);

    // 🧾 guardar en historial
    insumo.compras.push({
      cantidad: Number(cantidad),
      precio: Number(precio) || 0,
      fecha: new Date()
    });

    await insumo.save();

    return {
      ok: true,
      stockActual: insumo.stockActual,
      insumo: { ...insumo.toObject(), _id: insumo._id.toString() }
    };
  } catch (err) {
    console.error("❌ Error creando compra de insumo:", err);
    return { ok: false, error: err.message };
  }
});


ipcMain.handle("listar-stock-real", async () => {
  try {
    const insumos = await Insumo.find({}).sort({ nombre: 1 }).lean();

    const stock = insumos.map(i => ({
      _id: i._id.toString(),
      nombre: i.nombre,
      unidad: i.unidad,
      total: i.stockActual || 0,   // 📦 inventario real
      compras: i.compras || []     // 🧾 historial
    }));

    return { ok: true, stock };
  } catch (err) {
    console.error("❌ Error listando stock real:", err);
    return { ok: false, error: err.message };
  }
});

ipcMain.handle("descontar-stock-por-consumo", async (_, consumos) => {
  try {
    // consumos: [{ insumoId, cantidadUsada }]
    for (const c of consumos) {
      const insumo = await Insumo.findById(c.insumoId);
      if (!insumo) continue;

      insumo.stockActual -= Number(c.cantidadUsada) || 0;
      if (insumo.stockActual < 0) insumo.stockActual = 0;

      await insumo.save();
    }

    return { ok: true };
  } catch (err) {
    console.error("❌ Error descontando stock:", err);
    return { ok: false, error: err.message };
  }
});

// ===============================
// 📉 IPC — CONSUMO DE INSUMOS POR MES (SOLO CANTIDADES)
// ===============================
ipcMain.handle("listar-consumo-insumos-por-mes", async () => {
  try {
    // 1) Traer cierres
    const cierres = await mongoose.connection
      .collection("cierres")
      .find({})
      .toArray();

    // 2) Traer productos con recetas
    const productos = await Producto.find({ activo: true }).lean();

    // Mapa de productos por nombre normalizado
    const norm = (s) => String(s || "").toLowerCase().trim();
    const mapaProductos = {};
    productos.forEach(p => {
      mapaProductos[norm(p.nombre)] = p;
    });

    // 3) Acumulador: insumoId -> { unidad, porMes: { "YYYY-MM": cantidad } }
    const consumo = {};

    // Helper para key de mes
    const monthKey = (d) => {
      const dt = new Date(d);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    };

    // 4) Recorrer cierres y ventas
    cierres.forEach(cierre => {
      const fecha = cierre.fecha || cierre.createdAt;
      if (!fecha) return;
      const mk = monthKey(fecha);

      (cierre.mesas || []).forEach(mesa => {
        (mesa.items || []).forEach(item => {
          const nombreProd = norm(item.consumicion);
          const cantidadVendida = Number(item.cantidad) || 0;
          if (!nombreProd || cantidadVendida <= 0) return;

          const prod = mapaProductos[nombreProd];
          if (!prod || !Array.isArray(prod.insumos)) return;

          prod.insumos.forEach(rec => {
            const insumoId = String(rec.insumoId || "");
            if (!insumoId) return;

            const cantInsumoPorUnidad = Number(rec.cantidad) || 0;
            const totalConsumido = cantInsumoPorUnidad * cantidadVendida;

            if (!consumo[insumoId]) {
              consumo[insumoId] = { porMes: {} };
            }

            consumo[insumoId].porMes[mk] =
              (consumo[insumoId].porMes[mk] || 0) + totalConsumido;
          });
        });
      });
    });

    // 5) Adjuntar nombre + unidad del insumo
    const insumos = await Insumo.find({}).lean();
    const mapaInsumos = {};
    insumos.forEach(i => {
      mapaInsumos[String(i._id)] = i;
    });

    const salida = Object.entries(consumo).map(([insumoId, data]) => {
      const insumo = mapaInsumos[insumoId];
      return {
        insumoId,
        nombre: insumo?.nombre || "Insumo",
        unidad: insumo?.unidad || "",
        consumoPorMes: data.porMes
      };
    });

    return { ok: true, consumo: salida };
  } catch (err) {
    console.error("❌ Error calculando consumo de insumos por mes:", err);
    return { ok: false, error: err.message };
  }
});


// ===============================
// 📊 IPC — LEER CIERRES (SOLO LECTURA)
// ===============================
ipcMain.handle("estadisticas-leer-cierres", async () => {
  try {
    const cierres = await mongoose.connection
      .collection("cierres")
      .find({})
      .toArray();

    console.log("📦 Cierres enviados:", cierres.length);
    return { ok: true, cierres };
  } catch (err) {
    console.error("❌ Error leyendo cierres:", err);
    return { ok: false, error: err.message };
  }
});
// ===============================
// 📊 IPC — LEER PRODUCTOS (PARA ESTADÍSTICAS)
// ===============================
ipcMain.handle("estadisticas-leer-productos", async () => {
  try {
    const productos = await Producto.find({ activo: true })
      .sort({ nombre: 1 })
      .lean();

    return {
      ok: true,
      productos: productos.map(p => ({
        ...p,
        _id: p._id.toString(),
        insumos: (p.insumos || []).map(i => ({
          ...i,
          insumoId: i.insumoId?.toString?.() || i.insumoId
        }))
      }))
    };
  } catch (err) {
    console.error("❌ Error leyendo productos para estadísticas:", err);
    return { ok: false, error: err.message };
  }
});
