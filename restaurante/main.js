    // 🧩 IMPORTS PRINCIPALES
    const { app: electronApp, BrowserWindow, ipcMain } = require("electron");
    const path = require("path");
    const fs = require("fs");
    const { exec } = require("child_process");

    // 🧩 MONGO + SERVIDOR WEB
    const mongoose = require("mongoose");
    const express = require("express");
    const bodyParser = require("body-parser");
    const cors = require("cors");
    const http = require("http");
    const { Server } = require("socket.io");
    const os = require("os"); // 👈 AGREGÁ ESTA LÍNEA AQUÍ

  // 🛵 DELIVERY
  const Delivery = require("./delivery.model");
  const DeliveryActivos = require("./DeliveryActivos.model"); // ✅ FALTABA


  // 🚀 EXPRESS APP (WEB)
  const app = express(); // 👈 ESTE es el de Express

  // 📦 MODELOS (Mongo)
  const Producto = require("./producto.model");
  const CocinaPedido = require("./cocinaPedido.model");


  // 🧠 FUNCIONES
  const {
    seedMesas,
    obtenerMesas,
    guardarMesaActiva,
    cerrarMesa,
  } = require("./funciones");
  const MesasActivas = require("./MesasActivas");




  // ❌❌ ELIMINADO: electron-pos-printer
  // const { PosPrinter } = require("electron-pos-printer"); ← eliminado

  // =====================================================
  // 🖼️ CARGAR LOGO (PNG → Base64) — SIN DUPLICAR fs
  // =====================================================
  let LOGO_BASE64 = "";

  try {
    const logoPath = path.join(__dirname, "Logo.png"); // tu archivo Logo.png
    const imgBuffer = fs.readFileSync(logoPath);
    LOGO_BASE64 = imgBuffer.toString("base64");
    console.log("🟢 Logo Base64 cargado correctamente.");
  } catch (err) {
    console.error("❌ Error cargando Logo.png:", err);
  }


  // =====================================================
  // ⚙️ CONFIGURACIÓN GENERAL
  // =====================================================
  electronApp.disableHardwareAcceleration();


  mongoose
    .connect("mongodb://localhost:27017/restaurante", {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    })
    .then(async () => {
      console.log("✅ MongoDB conectado");

      // 🧹 LIMPIEZA REAL DE MESAS FANTASMA
      const res = await Mesa.updateMany(
        { estado: "abierta" },
        { $set: { estado: "cerrada" } }
      );

      console.log(`🧹 Mesas abiertas cerradas al iniciar: ${res.modifiedCount}`);
    })
    .catch(err => console.error("❌ Error MongoDB:", err));


  // =====================================================
  // 👤 MODELO USUARIO
  // =====================================================
  const Usuario = mongoose.model(
    "Usuario",
    new mongoose.Schema({
      username: String,
      password: String,
      rol: { type: String, default: "mozo" },
      activo: { type: Boolean, default: false },
    })
  );

  // Crear usuario santi
  Usuario.findOne({ username: "santi" })
    .then(
      (user) =>
        !user &&
        Usuario.create({ username: "santi", password: "1234y", rol: "admin" })
    )
    .then(() => console.log("👑 Usuario santi listo"))
    .catch((err) => console.error("Error creando usuario santi:", err));
  // 🔓 FIX GLOBAL: liberar usuarios al iniciar la app
  mongoose.connection.once("open", async () => {
    await Usuario.updateMany({}, { $set: { activo: false } });
    console.log("🔓 Usuarios liberados al iniciar");
  });

  // =====================================================
  // 🟢 MODELO MESAS ACTIVAS
  // 👉 espejo directo del cache (fuente de verdad)
  // =====================================================

  const MesaSchema = new mongoose.Schema({
    numero: {
      type: Number,
      required: true,
      unique: true
    },

    // 🆕 nombre lógico de la mesa
    // ej: "Mesa Juan", "Mesa Ventana", "Cumpleaños Ana"
    nombre: {
      type: String,
      default: ""
    },

    sector: {
      type: String,
      default: "salon"
    },

    capacidad: {
      type: Number,
      default: 4
    },

    activa: {
      type: Boolean,
      default: true
    },

    // 🆕 métodos de pago usados en la mesa
    // (se completa desde MesasActivas / cierre)
    metodosPago: [
      {
        metodo: {
          type: String, // efectivo, tarjeta, qr, etc.
          required: true
        },
        monto: {
          type: Number,
          required: true
        }
      }
    ]
  });


  module.exports = mongoose.model("Mesas", MesaSchema);


  // =====================================================
  // 🍽️ MODELO MESA — CACHE PURO (MESAS ABIERTAS)
  // =====================================================

  const Mesa = mongoose.model(
    "Mesa",
    new mongoose.Schema(
      {
        numero: {
          type: String,
          required: true,
          index: true,
        },

        usuario: {
          type: String,
          required: true,
        },

        estado: {
          type: String,
          enum: ["abierta", "cerrada"],
          default: "abierta",
          index: true,
        },

        // 🆕 nombre lógico de la cuenta
        nombre: {
          type: String,
          default: ""
        },

        // 🆕 métodos de pago dinámicos
        metodosPago: [
          {
            metodo: String,
            monto: Number
          }
        ],

        // ===============================
        // 📦 ITEMS EN MEMORIA
        // ===============================
        items: {
          type: [
            {
              consumicion: String,
              agregados: [String],
              cantidad: Number,
              entregado: Number,
              pendiente: Number,
            },
          ],
          default: [],
        },
      },
      {
        collection: "mesas",
        timestamps: true,
      }
    )
  );

  module.exports = Mesa;

  // =====================================================
  // 👤 USUARIOS — IPC (Electron)
  // =====================================================

  // Obtener usuarios (FIX: convertir _id a string)
  ipcMain.handle("obtener-usuarios", async () => {
    try {
      const usuarios = await Usuario.find().lean();

      const usuariosConIdString = usuarios.map(u => ({
        ...u,
        _id: u._id.toString()   // 🔥 FIX CLAVE
      }));

      return usuariosConIdString;

    } catch (err) {
      console.error("❌ Error obteniendo usuarios:", err);
      return [];
    }
  });


  // Agregar usuario
  ipcMain.handle("agregar-usuario", async (event, data) => {
    try {
      if (!data.nombre || !data.password) {
        return { success: false, message: "Datos incompletos" };
      }

      const existe = await Usuario.findOne({ username: data.nombre.trim() });
      if (existe) return { success: false, message: "El usuario ya existe" };

      await Usuario.create({
        username: data.nombre.trim(),
        password: data.password.trim(),
        rol: "mozo",
        activo: false,
      });

      return { success: true };

    } catch (err) {
      console.error("❌ Error agregando usuario:", err);
      return { success: false };
    }
  });


  // Eliminar usuario (FIX: log para confirmar)
  ipcMain.handle("eliminar-usuario", async (event, id) => {
    try {
      console.log("🗑️ Eliminando usuario con ID:", id, "tipo:", typeof id);

      await Usuario.findByIdAndDelete(id);
      return { success: true };

    } catch (err) {
      console.error("❌ Error eliminando usuario:", err);
      return { success: false };
    }
  });


  // Editar usuario (FIX: ID seguro)
  ipcMain.handle("editar-usuario", async (event, data) => {
    try {
      const { id, nombre, password, rol } = data;
      console.log("✏️ Editando usuario:", id);

      const update = { username: nombre, rol };

      if (password && password.trim() !== "") {
        update.password = password.trim();
      }

      await Usuario.findByIdAndUpdate(id, update);
      return { success: true };

    } catch (err) {
      console.error("❌ Error editando usuario:", err);
      return { success: false };
    }
  });
  // =====================================================
  // 📦 RECETAS — IPC MAIN
  // =====================================================

  // Guardar o actualizar receta
  ipcMain.handle("guardar-receta", async (event, receta) => {
    try {
      let doc;

      if (receta._id) {
        doc = await Receta.findByIdAndUpdate(receta._id, receta, { new: true });
      } else {
        doc = await Receta.create(receta);
      }

      return { ok: true, data: doc };

    } catch (err) {
      console.error("❌ Error guardar-receta:", err);
      return { ok: false, error: err.message };
    }
  });

  // Obtener lista de recetas
  ipcMain.handle("obtener-recetas", async () => {
    try {
      const recetas = await Receta.find().sort({ createdAt: -1 });
      return { ok: true, data: recetas };
    } catch (err) {
      console.error("❌ Error obtener-recetas:", err);
      return { ok: false, error: err.message };
    }
  });

  // Obtener receta individual por ID
  ipcMain.handle("obtener-receta-id", async (event, id) => {
    try {
      const receta = await Receta.findById(id);
      if (!receta) return { ok: false, error: "Receta no encontrada" };

      return { ok: true, data: receta };
    } catch (err) {
      console.error("❌ Error obtener-receta-id:", err);
      return { ok: false, error: err.message };
    }
  });
  // =====================================================
  // ✏️ EDITAR RECETA — IPC
  // =====================================================
  ipcMain.handle("editar-receta", async (event, data) => {
    try {
      const { _id, nombre, ingredientes, precioTotal } = data;

      if (!_id) {
        return { ok: false, message: "ID inválido" };
      }

      // Validaciones mínimas
      if (!nombre || !Array.isArray(ingredientes) || ingredientes.length === 0) {
        return { ok: false, message: "Datos incompletos" };
      }

      const recetaActualizada = await Receta.findByIdAndUpdate(
        _id,
        {
          nombre,
          ingredientes,
          precioTotal,
          fechaCreacion: new Date().toLocaleString()
        },
        { new: true }
      );

      if (!recetaActualizada) {
        return { ok: false, message: "Receta no encontrada" };
      }

      return { ok: true, data: recetaActualizada.toObject() };

    } catch (err) {
      console.error("❌ Error editando receta:", err);
      return { ok: false, message: "Error interno" };
    }
  });

  // =====================================================
  // 📦 INSUMOS — IPC MAIN (HANDLES LIMPIOS)
  // =====================================================

  // ➕ CREAR o ✏️ EDITAR INSUMO
  ipcMain.handle("guardar-insumo", async (event, data) => {
    try {
      let saved;

      if (data?._id) {
        saved = await Insumo.findByIdAndUpdate(
          data._id,
          data,
          { new: true, runValidators: true }
        ).lean();
      } else {
        const nuevo = await Insumo.create(data);
        saved = nuevo.toObject();
      }

      return { ok: true, data: saved };

    } catch (err) {
      console.error("❌ Error guardar-insumo:", err);
      return { ok: false, error: err.message };
    }
  });

  // 📄 OBTENER TODOS LOS INSUMOS
  ipcMain.handle("obtener-insumos", async () => {
    try {
      const lista = await Insumo.find().lean();
      return { ok: true, data: lista };
    } catch (err) {
      console.error("❌ Error obtener-insumos:", err);
      return { ok: false, error: err.message };
    }
  });

  // 🔍 OBTENER INSUMO POR ID
  ipcMain.handle("obtener-insumo-id", async (event, id) => {
    try {
      const insumo = await Insumo.findById(id).lean();
      if (!insumo) return { ok: false, error: "Insumo no encontrado" };
      return { ok: true, data: insumo };
    } catch (err) {
      console.error("❌ Error obtener-insumo-id:", err);
      return { ok: false, error: err.message };
    }
  });

  ipcMain.handle("eliminar-insumo", async (event, id) => {
    console.log("🧨 eliminar-insumo recibido:", id, typeof id);

    try {
      if (typeof id === "object" && id?._id) {
        id = id._id;
      }

      if (typeof id !== "string") {
        throw new Error("ID inválido: " + JSON.stringify(id));
      }

      await Insumo.findByIdAndDelete(id);
      return { ok: true };
    } catch (err) {
      console.error("❌ Error eliminar-insumo:", err);
      return { ok: false, error: err.message };
    }
  });


  // =====================================================
  // 🗑️ ELIMINAR RECETA
  // =====================================================
  ipcMain.handle("eliminar-receta", async (event, id) => {
    try {
      await Receta.findByIdAndDelete(id);
      return { ok: true };
    } catch (err) {
      console.error("❌ Error al eliminar receta:", err);
      return { ok: false, error: err.message };
    }
  });




  // =====================================================
  // 💰 MODELO CIERRE DE CAJA (usa colección 'cierres')
  // =====================================================
  // 💰 MODELO CIERRE DE CAJA (usa colección 'cierres')
  const CierreCaja = mongoose.model(
    "CierreCaja",
    new mongoose.Schema(
      {
        fecha: { type: String, required: true }, // ej: "14/11/2025"
        cajaInicial: { type: Number, default: null },

        totalEfectivo: { type: Number, default: 0 },
        totalQR: { type: Number, default: 0 },
        totalTransferencia: { type: Number, default: 0 },
        totalTarjeta: { type: Number, default: 0 },
        totalSinDefinir: { type: Number, default: 0 },
        totalGeneral: { type: Number, default: 0 },

        // 🆕 NUEVOS
        gananciaDelivery: { type: Number, default: 0 },
        gananciaReserva: { type: Number, default: 0 },

        cerrado: { type: Boolean, default: false },

        // guardamos las mesas del día (tal cual llegan)
        mesas: { type: [mongoose.Schema.Types.Mixed], default: [] },

        // 🆕 Retiros de caja: monto + descripción
        retiros: {
          type: [
            {
              descripcion: String,
              monto: Number,
            },
          ],
          default: [],
        },
      },
      { collection: "cierres", timestamps: true }
    )
  );

  // =====================================================
  // 🧠 HELPERS — CIERRE DE CAJA (MEMORIA CONSTANTE)
  // =====================================================
  async function obtenerOCrearCierreActivo(fecha) {
    let cierre = await CierreCaja.findOne({ fecha, cerrado: false });

    if (!cierre) {
      cierre = await CierreCaja.create({
        fecha,
        cerrado: false,
        mesas: [],
        retiros: [],
        totalEfectivo: 0,
        totalQR: 0,
        totalTransferencia: 0,
        totalTarjeta: 0,
        totalSinDefinir: 0,
        totalGeneral: 0,
        gananciaDelivery: 0,
        gananciaReserva: 0
      });
    }

    return cierre;
  }

  // =====================================================
  // 🌐 EXPRESS + SOCKET.IO
  // =====================================================
  const appWeb = express();
  appWeb.use(cors());
  appWeb.use(bodyParser.json());

  appWeb.use(
    express.static(__dirname, {
      extensions: ["html", "js", "css"],
      index: "index.html",
    })
  );

  appWeb.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    next();
  });

  const server = http.createServer(appWeb);
  const io = new Server(server, { cors: { origin: "*" } });

  // =====================================================
  // 🔐 LOGIN / LOGOUT WEB
  // =====================================================
  appWeb.post("/api/login", async (req, res) => {
    const { username, password } = req.body;

    try {
      const user = await Usuario.findOne({ username: username.trim() });

      if (!user)
        return res.json({ success: false, message: "Usuario no encontrado" });

      if (user.password.trim() !== password.trim())
        return res.json({ success: false, message: "Contraseña incorrecta" });

      // 🔓 WEB: permitir siempre relogin
      user.activo = true;
      await user.save();

      res.json({ success: true, rol: user.rol });

    } catch (err) {
      console.error("Error login web:", err);
      res.json({ success: false, message: "Error interno del servidor" });
    }
  });


  appWeb.post("/api/logout", async (req, res) => {
    try {
      const { username } = req.body;
      await Usuario.updateOne({ username }, { $set: { activo: false } });
      res.json({ ok: true });
    } catch {
      res.json({ ok: false });
    }
  });

  // =====================================================
  // 🧠 VARIABLES EN MEMORIA
  // =====================================================
  let ventanaPrincipal;
  let pedidosEnCurso = [];
  let comentariosGlobales = [];
  let mesasCerradas = []; // 🆕 Cierre de caja
  let mesasCache = {}; // 🟣 AQUÍ CREAMOS LA MEMORIA CACHÉ DE MESAS


  // =====================================================
  // 🪟 CREAR VENTANA ELECTRON
  // =====================================================
  // =====================================================
  // 🪟 CREAR VENTANA ELECTRON
  // =====================================================
// =====================================================
// 🪟 CREAR VENTANA ELECTRON
// =====================================================
function crearVentanaPrincipal() {
  // Asegúrate de tener 'icono.png' en la misma carpeta que main.js
  const iconoPath = path.join(__dirname, 'logoo.png'); 

  ventanaPrincipal = new BrowserWindow({
    width: 1200,
    height: 800,
    // 👇 ESTA ES LA LÍNEA QUE AGREGA EL LOGO 👇
    icon: iconoPath, 
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  ventanaPrincipal
    .loadFile(path.join(__dirname, "index.html"))
    .then(() => console.log("📄 Ventana principal cargada con logo"))
    .catch((err) => console.error("❌ Error cargando index:", err));
}



  electronApp.whenReady().then(crearVentanaPrincipal);


  app.on("before-quit", async () => {
    await Usuario.updateMany({}, { $set: { activo: false } });
  });

  // =====================================================
  // 🔐 LOGIN ELECTRON
  // =====================================================
  ipcMain.handle("login", async (event, username, password) => {
    try {
      const user = await Usuario.findOne({ username });
      if (!user) return { success: false, message: "Usuario no encontrado" };
      if (user.password !== password)
        return { success: false, message: "Contraseña incorrecta" };
      if (user.activo)
        return { success: false, message: "Usuario ya conectado" };

      user.activo = true;
      await user.save();
      return { success: true, rol: user.rol };
    } catch (err) {
      console.error("Error login Electron:", err);
      return { success: false, message: "Error al iniciar sesión" };
    }
  });

  ipcMain.on("logout", async (event, username) => {
    try {
      await Usuario.updateOne({ username }, { $set: { activo: false } });
    } catch (err) {
      console.error("❌ Error al cerrar sesión:", err);
    }
  });

  // =====================================================
  // ⚠️ DETECTOR DE MESA DUPLICADA
  // =====================================================

  // =====================================================
  // 📦 PEDIDOS — ELECTRON
  // =====================================================
  ipcMain.handle("obtener-pedidos", () => pedidosEnCurso);

  ipcMain.handle("enviarPedidos", (event, data) => {
    if (Array.isArray(data)) pedidosEnCurso.push(...data);
    else pedidosEnCurso.push(data);

    // 🔥 AVISAR A COCINA (ESTO FALTABA)
    BrowserWindow.getAllWindows().forEach(w => {
      w.webContents.send("actualizar-pedidos", pedidosEnCurso);
    });

    return { ok: true };
  });


  // =====================================================
  // 📦 PEDIDOS — WEB
  // =====================================================

  // =====================================================
  // 📦 PEDIDOS — WEB (ROBUSTO)
  // Acepta:
  //  - Array de pedidos  [{ mesa, usuario, items }]
  //  - Pedido único       { mesa, usuario, items }
  // =====================================================
  appWeb.post("/api/pedidos", (req, res) => {

    // =====================================================
    // 🧠 NORMALIZAR ENTRADA
    // =====================================================
    let pedidos = [];

    if (Array.isArray(req.body)) {
      pedidos = req.body;
    } else if (req.body && Array.isArray(req.body.items)) {
      pedidos = [req.body];
    }

    if (!pedidos.length) {
      return res.status(400).json({
        ok: false,
        message: "⚠️ Pedido vacío o formato inválido"
      });
    }

  

    // =====================================================
    // 📥 INGRESO DE PEDIDOS
    // =====================================================
    pedidos.forEach(pedido => {

      const usuario = pedido.usuario || pedido.mozo || "Mozo";

      const esDelivery =
        typeof pedido.mesa === "string" &&
        pedido.mesa.toLowerCase().includes("delivery");

      let existente = pedidosEnCurso.find(x => {
        if (esDelivery && x.deliveryId)
          return x.deliveryId === pedido.deliveryId;
        return x.mesa == pedido.mesa && x.usuario == usuario;
      });

      // =================================================
      // 🔧 FIX CLAVE: usar pedido.items (NO pedido entero)
      // =================================================
      if (existente) {
        existente.items.push(...pedido.items);
      } else {
        pedidosEnCurso.push({
          mesa: pedido.mesa,
          usuario,
          items: [...pedido.items],
          comentarios: [],
          deliveryId: esDelivery
            ? `D-${Date.now()}-${Math.floor(Math.random() * 1000)}`
            : null
        });
      }
    });

    // =====================================================
    // 🔄 SYNC GLOBAL
    // =====================================================
    io.emit("actualizar-pedidos", pedidosEnCurso);

    if (ventanaPrincipal) {
      ventanaPrincipal.webContents.send(
        "actualizar-pedidos",
        pedidosEnCurso
      );
    }

    console.log("🍳 Pedidos enviados a cocina (Web)");

    res.json({
      ok: true,
      pedidos: pedidosEnCurso
    });
  });
  io.on("connection", socket => {
    console.log("🍳 Cocina conectada");
    socket.emit("actualizar-pedidos", pedidosEnCurso);
  });


  // =====================================================
  // 📦 PEDIDOS — WEB (OBTENER)
  // =====================================================
  appWeb.get("/api/pedidos", (req, res) => {
    res.json(pedidosEnCurso);
  });


  // =====================================================
  // 💬 COMENTARIOS — ELECTRON + WEB
  // =====================================================
  ipcMain.on("enviar-comentario", (event, data) => {
    comentariosGlobales.push(data);
    io.emit("nuevo-comentario", data);
    if (ventanaPrincipal)
      ventanaPrincipal.webContents.send("nuevo-comentario", data);
  });

  appWeb.post("/api/comentarios", (req, res) => {
    const data = req.body;
    comentariosGlobales.push(data);
    io.emit("nuevo-comentario", data);
    if (ventanaPrincipal)
      ventanaPrincipal.webContents.send("nuevo-comentario", data);
    res.json({ ok: true });
  });

  appWeb.get("/api/comentarios", (req, res) => res.json(comentariosGlobales));

  // =====================================================
  // =====================================================
  // 🌱 SEED INICIAL — CREAR MESAS FIJAS (1–20)
  // =====================================================
  mongoose.connection.once("open", async () => {
    try {
      console.log("🟢 MongoDB conectado");
      await seedMesas();
    } catch (err) {
      console.error("❌ Error ejecutando seedMesas:", err);
    }
  });

  ipcMain.handle("obtener-mesas", async () => {
    try {
      const mesas = await MesasActivas.find({}).lean();
      const mapa = {};

      mesas.forEach(m => {
        mapa[m.numero] = m;
      });

      const payload = [];
      for (let i = 1; i <= 40; i++) {   // 🔥 antes 20
        const m = mapa[i];
        payload.push({
          numero: i,
          estado: m?.estado || "cerrada",
          filas: m?.filas || [],
          pagos: m?.pagos || [],
          usuario: m?.usuario || ""
        });
      }

      return payload;

    } catch (err) {
      console.error("❌ Error obtener-mesas (Electron):", err);
      return [];
    }
  });


  // =====================================================
  // 🍽️ PRODUCTOS DE VENTA (Electron)
  // =====================================================
 ipcMain.handle("listar-productos-venta", async () => {
  try {
    const productos = await Producto.find(
      { activo: true },
      { nombre: 1, precioVenta: 1, categoria: 1, _id: 0 }
    ).lean();

    return productos.map(p => ({
      nombre: p.nombre,
      precio: p.precioVenta || 0,
      categoria: p.categoria || ""
    }));

  } catch (err) {
    console.error("❌ Error listar-productos-venta:", err);
    return [];
  }
});;


  // =====================================================
  // 🧱 MESAS — OBTENER (Electron)
  // =====================================================
  // =====================================================
  // 🟩 OBTENER MESAS — GRID (DEBUG REAL)
  // =====================================================




  // =====================================================
  // 💾 GUARDAR / ACTUALIZAR MESA ACTIVA (Electron)
  // =====================================================
// =====================================================
// 💾 GUARDAR / ACTUALIZAR MESA ACTIVA (Electron) — FIX REAL
// =====================================================
ipcMain.handle("guardar-mesa-activa", async (_event, payload) => {
  try {
    const { numero, filas = [], pagos = [], usuario } = payload;

    if (!numero) {
      throw new Error("Mesa sin número");
    }

    let mesa = await MesasActivas.findOne({ numero });

    // 🆕 Si no existe la creamos
    if (!mesa) {
      mesa = new MesasActivas({
        numero,
        estado: "abierta",
        filas: [],
        pagos: [],
        usuario: usuario || ""
      });
    }

    // 🔥 CLAVE: REEMPLAZAR COMPLETAMENTE (NO MERGE)
    mesa.filas = Array.isArray(filas) ? filas : [];
    mesa.pagos = Array.isArray(pagos) ? pagos : mesa.pagos;

    // Estado automático
    mesa.estado = mesa.filas.length > 0 ? "abierta" : "cerrada";

    mesa.usuario = usuario || mesa.usuario;
    mesa.updatedAt = new Date();

    await mesa.save();

    // 🔔 Notificar a TODAS las ventanas Electron
    BrowserWindow.getAllWindows().forEach(w =>
      w.webContents.send("mesas-cambiadas")
    );

    // 🔔 Notificar versión Web
    if (typeof io !== "undefined") {
      io.emit("mesas-cambiadas");
    }

    return { ok: true };

  } catch (err) {
    console.error("❌ Error guardar-mesa-activa (Electron):", err);
    return { ok: false, error: err.message };
  }
});


  // =====================================================
  // ❌ ELIMINAR PEDIDO DE MESA ACTIVA (Electron)  ⭐ NUEVO
  // =====================================================
  ipcMain.handle("eliminar-pedido-mesa", async (event, payload) => {
    try {
      const { numero, pedidoId } = payload;

      console.log("❌ MAIN eliminar-pedido-mesa:", payload);

      if (!numero || !pedidoId) {
        throw new Error("Datos incompletos (numero / pedidoId)");
      }

      const mesa = await MesasActivas.findOne({ numero });
      if (!mesa) throw new Error("Mesa no encontrada");

      mesa.filas = (mesa.filas || []).filter(p => p.id !== pedidoId);
      mesa.updatedAt = new Date();

      // si quedó vacía, la cerramos
      if (mesa.filas.length === 0) {
        mesa.estado = "cerrada";
      }

      await mesa.save();

      return { ok: true };
    } catch (err) {
      console.error("❌ Error eliminar-pedido-mesa (Electron):", err);
      return { ok: false, error: err.message };
    }
  });

  // =====================================================
  // 🧹 CERRAR / LIMPIAR MESA ACTIVA (Electron)
  // =====================================================
  ipcMain.handle("cerrar-mesa-activa", async (event, numeroMesa) => {
    try {
      const numero = Number(numeroMesa);

      await MesasActivas.findOneAndUpdate(
        { numero },
        {
          $set: {
            estado: "cerrada",
            filas: [],
            pagos: [],
            usuario: "",
            updatedAt: new Date()
          }
        }
      );

      console.log("🧹 Mesa limpiada:", numero);
      return { ok: true };

    } catch (err) {
      console.error("❌ Error cerrando mesa activa:", err);
      return { ok: false, error: err.message };
    }
  });

  // =====================================================
  // 🌐 SOCKET.IO — WEB (MESAS + COCINA)
  // =====================================================
 io.on("connection", (socket) => {
  console.log("🟢 Cliente conectado (Socket.io)");

  // =====================================================
  // 📦 PRODUCTOS — SYNC GLOBAL (DESDE CREPPY STOCK)
  // =====================================================
  socket.on("productos-cambiados", () => {
    console.log("📦 productos-cambiados recibido desde Stock");
    io.emit("productos-cambiados");
    BrowserWindow.getAllWindows().forEach(w => {
      w.webContents.send("productos-cambiados");
    });
  });

  // =====================================================
  // 🍳 COCINA — REFRESH INICIAL
  // =====================================================
  socket.emit("cocina-actualizada");

  // =====================================================
  // 🔄 PEDIR MESAS (WEB) — GRID
  // =====================================================
  socket.on("pedir-mesas", async () => {
    try {
      const mesas = await MesasActivas.find({}).lean();
      const mapa = {};
      mesas.forEach(m => { mapa[m.numero] = m; });

      const payload = [];
      for (let i = 1; i <= 40; i++) {
        const m = mapa[i];
        payload.push({
          numero: i,
          estado: m?.estado || "cerrada",
          filas: m?.filas || [],
          pagos: m?.pagos || [],
          usuario: m?.usuario || ""
        });
      }
      socket.emit("mesas-sync", payload);
    } catch (err) {
      console.error("❌ Error pedir-mesas:", err);
    }
  });

  // =====================================================
  // 🖨️ WEB → PEDIR IMPRESIÓN CON NOTA (CORREGIDO)
  // =====================================================
  socket.on("imprimir-pedido-mesa", async (data) => {
    try {
      // Soportamos si llega el número directo o el objeto { numero, nota }
      const numeroMesa = typeof data === 'object' ? data.numero : data;
      const notaDesdeWeb = typeof data === 'object' ? data.nota : "";

      console.log(`🖨️ Impresión WEB - Mesa: ${numeroMesa} | Nota: ${notaDesdeWeb}`);

      const mesa = await MesasActivas.findOne({
        numero: Number(numeroMesa)
      }).lean();

      if (!mesa || !mesa.filas) return;

      // 🔥 INYECTAMOS LA NOTA: Se la pegamos al objeto para que Electron la vea
      mesa.notaTemporal = notaDesdeWeb; 

      if (ventanaPrincipal) {
        ventanaPrincipal.webContents.send(
          "imprimir-pedido-desde-web",
          mesa
        );
      }
    } catch (err) {
      console.error("❌ Error socket imprimir-pedido-mesa:", err);
    }
  });

  // =====================================================
  // 💾 GUARDAR / ACTUALIZAR MESA ACTIVA (WEB)
  // =====================================================
  socket.on("guardar-mesa-activa", async (payload) => {
    try {
      const { numero, filas = [], usuario } = payload;
      if (!numero) throw new Error("Mesa sin número");

      let mesa = await MesasActivas.findOne({ numero });

      if (!mesa) {
        mesa = new MesasActivas({
          numero,
          estado: "abierta",
          filas: [],
          usuario: usuario || ""
        });
      }

      // MERGE INTELIGENTE POR ID
      const mapa = new Map();
      (mesa.filas || []).forEach(f => { mapa.set(f.id, f); });
      filas.forEach(f => { mapa.set(f.id, f); });

      mesa.filas = Array.from(mapa.values());
      mesa.estado = mesa.filas.length > 0 ? "abierta" : "cerrada";
      mesa.usuario = usuario || mesa.usuario;
      mesa.updatedAt = new Date();

      await mesa.save();

      // SINCRONIZACIÓN GLOBAL
      io.emit("mesas-cambiadas");
      BrowserWindow.getAllWindows().forEach(w =>
        w.webContents.send("mesas-cambiadas")
      );

      socket.emit("mesa-guardada", { numero });
    } catch (err) {
      console.error("❌ Error guardar-mesa-activa (Web):", err);
      socket.emit("mesa-error", { error: err.message });
    }
  });

  // =====================================================
  // ❌ ELIMINAR PEDIDO DE MESA ACTIVA (WEB)
  // =====================================================
  socket.on("eliminar-pedido-mesa", async (payload) => {
    try {
      const { numero, pedidoId } = payload;
      if (!numero || !pedidoId) throw new Error("Datos incompletos");

      const mesa = await MesasActivas.findOne({ numero });
      if (!mesa) throw new Error("Mesa no encontrada");

      mesa.filas = (mesa.filas || []).filter(p => p.id !== pedidoId);
      mesa.updatedAt = new Date();

      if (mesa.filas.length === 0) {
        mesa.estado = "cerrada";
      }

      await mesa.save();
      io.emit("mesas-cambiadas"); // Avisar a todos del cambio
      socket.emit("pedido-eliminado", { numero, pedidoId });
    } catch (err) {
      console.error("❌ Error eliminar-pedido-mesa (Web):", err);
      socket.emit("mesa-error", { error: err.message });
    }
  });

  // =====================================================
  // 🍽️ PRODUCTOS DE VENTA (WEB) — CATEGORÍAS CORREGIDAS
  // =====================================================
  socket.on("pedir-productos-venta", async () => {
    try {
      // 1. Buscamos incluyendo la CATEGORÍA
      const productos = await Producto.find(
        { activo: true },
        { nombre: 1, precioVenta: 1, categoria: 1, _id: 0 } 
      ).lean();

      // 2. Mapeamos incluyendo la categoría para que los submenús funcionen
      socket.emit(
        "productos-venta-sync",
        productos.map(p => ({
          nombre: p.nombre,
          precio: p.precioVenta || 0,
          categoria: p.categoria || "Otros"
        }))
      );
      
      console.log(`📦 Enviados ${productos.length} productos con categorías.`);
    } catch (err) {
      console.error("❌ Error pedir-productos-venta (Web):", err);
    }
  });

}); // Fin io.on connection


  //delivery 
  // =====================================================
  // 🛵 DELIVERY — IMPORTS
  // =====================================================


  // =====================================================
  // 🌱 SEED DELIVERY (1–10)
  // =====================================================
  async function seedDelivery() {
    const count = await Delivery.countDocuments();
    if (count > 0) return;

    const deliveries = [];
    for (let i = 1; i <= 10; i++) {
      deliveries.push({
        numero: i,
        nombre: "",
        sector: "delivery",
        capacidad: 1,
        activa: true
      });
    }

    await Delivery.insertMany(deliveries);
    console.log("🛵 Delivery creados (1–10)");
  }

  // =====================================================
  // 🔌 CONEXIÓN MONGO — AGREGAR SEED DELIVERY
  // =====================================================
  mongoose.connection.once("open", async () => {
    try {
      console.log("🟢 MongoDB conectado");
      await seedMesas();
      await seedDelivery();
    } catch (err) {
      console.error("❌ Error ejecutando seeds:", err);
    }
  });

  // =====================================================
  // 📥 IPC — OBTENER DELIVERY
  // =====================================================
  ipcMain.handle("obtener-delivery", async () => {
    return await Delivery.find().sort({ numero: 1 }).lean();
  });

  // =====================================================
  // 📥 IPC — OBTENER DELIVERY ACTIVOS
  // =====================================================
  ipcMain.handle("obtener-delivery-activos", async () => {
    return await DeliveryActivos.find().lean();
  });

  // =====================================================
  // 💾 IPC — GUARDAR / ACTUALIZAR DELIVERY ACTIVO
  // =====================================================
  ipcMain.handle("guardar-delivery-activo", async (e, data) => {
    try {
      const delivery = await DeliveryActivos.findOneAndUpdate(
        { numero: data.numero },
        data,
        { upsert: true, new: true }
      );

      return { ok: true, delivery };
    } catch (err) {
      console.error("❌ Error guardar delivery activo:", err);
      return { ok: false, error: err.message };
    }
  });

  // =====================================================
  // ❌ IPC — CERRAR DELIVERY
  // =====================================================
  ipcMain.handle("cerrar-delivery", async (e, numero) => {
    try {
      const delivery = await DeliveryActivos.findOne({ numero });
      if (!delivery) {
        return { ok: false, error: "Delivery no encontrado" };
      }

      await DeliveryActivos.deleteOne({ numero });

      return { ok: true };
    } catch (err) {
      console.error("❌ Error cerrar delivery:", err);
      return { ok: false, error: err.message };
    }
  });

  // cocina cosas de su memoria
  // =====================================================
  // 🍳 COCINA — MEMORIA PERSISTENTE (MAIN.JS)
  // =====================================================


  // ===============================
  // 🔑 HELPERS
  // ===============================
  function keyItem(i) {
    const cons = String(i?.consumicion || "");
    const ag = Array.isArray(i?.agregados) ? i.agregados.join("|") : "";
    return `${cons}__${ag}`;
  }

  function mergeItems(itemsViejos = [], itemsNuevos = []) {
    const map = new Map();

    // 1️⃣ cargar items existentes
    itemsViejos.forEach(i => {
      map.set(keyItem(i), {
        consumicion: i.consumicion,
        cantidad: Number(i.cantidad || 0),
        agregados: Array.isArray(i.agregados) ? [...i.agregados] : [],
        entregado: !!i.entregado
      });
    });

    // 2️⃣ mergear items nuevos
    itemsNuevos.forEach(i => {
      const k = keyItem(i);
      const cant = Number(i.cantidad || 0);

      if (!map.has(k)) {
        map.set(k, {
          consumicion: i.consumicion,
          cantidad: cant,
          agregados: Array.isArray(i.agregados) ? [...i.agregados] : [],
          entregado: false
        });
      } else {
        const cur = map.get(k);
        if (!cur.entregado) {
          cur.cantidad += cant;
        }
        map.set(k, cur);
      }
    });

    return Array.from(map.values());
  }

  // =====================================================
  // 📥 RECIBIR PEDIDOS A COCINA (GUARDA EN MONGO)
  // =====================================================
  // =====================================================
  // 🍳 COCINA — RECIBIR PEDIDO (ELECTRON)
  // 👉 CADA ENVÍO CREA UN PEDIDO NUEVO
  // =====================================================
  ipcMain.handle("cocina-recibir-pedido", async (_e, payload) => {
    try {
      const {
        tipo = "mesa",
        referencia,
        items = [],
        comentarios = []
      } = payload || {};

      if (!referencia || !Array.isArray(items) || items.length === 0) {
        return { ok: false, error: "Payload inválido" };
      }

      // 🧠 Normalizar items
      const itemsNormalizados = items.map(i => ({
        ...i,
        entregado: false
      }));

      // ✅ CREAR SIEMPRE UN PEDIDO NUEVO
      const pedido = new CocinaPedido({
        tipo,
        referencia,
        items: itemsNormalizados,
        comentarios: Array.isArray(comentarios) ? comentarios : [],
        listo: false,
        createdAt: new Date()
      });

      await pedido.save();

      // 🔔 Notificar a todos (Electron + Web)
      BrowserWindow.getAllWindows().forEach(w =>
        w.webContents.send("cocina-actualizada")
      );
      io.emit("cocina-actualizada");

      return { ok: true };
    } catch (err) {
      console.error("❌ ipc cocina-recibir-pedido", err);
      return { ok: false };
    }
  });


  // =====================================================
  // 📤 OBTENER PEDIDOS DE COCINA (SOLO LECTURA)
  // =====================================================
  ipcMain.handle("obtener-pedidos-cocina", async () => {
    try {
      return await CocinaPedido.find()
        .sort({ updatedAt: 1 })
        .lean();
    } catch (err) {
      console.error("❌ obtener-pedidos-cocina", err);
      return [];
    }
  });


  // =====================================================
  // ✅ COCINA — MARCAR PEDIDO LISTO (SYNC REAL + REFRESH)
  // =====================================================
  ipcMain.handle("cocina-pedido-listo", async (_e, payload) => {
    console.log("🟢 [COCINA] handler cocina-pedido-listo INVOCADO");
    console.log("📦 payload recibido:", payload);

    try {
      const { tipo, referencia } = payload;

      // =========================
      // 1️⃣ COCINA PEDIDO
      // =========================
      const r1 = await CocinaPedido.updateOne(
        { tipo, referencia },
        {
          $set: {
            listo: true,
            "items.$[].entregado": true
          }
        }
      );

      console.log("✅ CocinaPedido.updateOne OK:", r1);

      // =========================
      // 2️⃣ MESAS ACTIVAS
      // =========================
      if (tipo === "mesa") {
        const numeroMesa = Number(referencia);
        console.log("🍽️ Buscando mesa:", numeroMesa);

        const mesa = await MesasActivas.findOne({ numero: numeroMesa });

        if (!mesa) {
          console.warn("⚠️ Mesa NO encontrada en MesasActivas");
          return { ok: false, error: "mesa_no_encontrada" };
        }

        console.log("📄 Mesa encontrada:", {
          numero: mesa.numero,
          filas: mesa.filas?.length
        });

        mesa.filas.forEach((f, i) => {
          console.log(`🔄 Actualizando fila ${i}:`, {
            producto: f.producto,
            antes: {
              enviadas: f.cantidades?.enviadas,
              estado: f.estado
            }
          });

          f.cantidades.enviadas = f.cantidades.total;
          f.estado = "Listo";

          console.log(`✅ Fila ${i} después:`, {
            enviadas: f.cantidades.enviadas,
            estado: f.estado
          });
        });

        mesa.markModified("filas");
        await mesa.save();
        console.log("💾 MesasActivas guardada OK");

        // =========================
        // 3️⃣ EMITIR EVENTO
        // =========================
        if (global.mainWindow) {
          console.log("📣 Emitiendo evento mesas-cambiadas");
          global.mainWindow.webContents.send("mesas-cambiadas");
        } else {
          console.warn("⚠️ global.mainWindow NO definido");
        }
      }

      console.log("🎉 cocina-pedido-listo FINALIZADO OK");
      return { ok: true };

    } catch (err) {
      console.error("❌ ERROR en cocina-pedido-listo:", err);
      return { ok: false, error: err.message };
    }
  });



  // =====================================================
  // 📦 COCINA — MARCAR ITEM ENTREGADO (SYNC REAL + REFRESH)
  // =====================================================
  ipcMain.handle("cocina-item-entregado", async (_e, payload) => {
    const { tipo, referencia, consumicion, agregados } = payload;

    // 1️⃣ actualizar CocinaPedido (un solo item)
    await CocinaPedido.updateOne(
      {
        tipo,
        referencia,
        "items.consumicion": consumicion,
        "items.entregado": false
      },
      {
        $set: {
          "items.$.entregado": true
        }
      }
    );

    // 2️⃣ actualizar MesasActivas
    if (tipo === "mesa") {
      const numeroMesa = Number(referencia);

      const mesa = await MesasActivas.findOne({ numero: numeroMesa });
      if (!mesa) return { ok: false };

      const fila = mesa.filas.find(f =>
        f.producto === consumicion &&
        JSON.stringify(f.agregados || []) === JSON.stringify(agregados || [])
      );

      if (fila) {
        fila.cantidades.enviadas = Math.min(
          fila.cantidades.total,
          (fila.cantidades.enviadas || 0) + 1
        );

        mesa.markModified("filas");
        await mesa.save();

        // 🔔 FIX REAL
        if (global.mainWindow) {
          global.mainWindow.webContents.send("mesas-cambiadas");
        }
      }
    }

    return { ok: true };
  });


  // =====================================================
  // 🗨️ AGREGAR COMENTARIO A COCINA
  // =====================================================
  ipcMain.handle("cocina-agregar-comentario", async (_, data) => {
    try {
      const { tipo, referencia, usuario = "Cocina", comentario } = data;
      if (!comentario) return { ok: false };

      await CocinaPedido.updateOne(
        { tipo, referencia },
        {
          $push: {
            comentarios: {
              usuario,
              comentario,
              fecha: new Date()
            }
          }
        }
      );

      BrowserWindow.getAllWindows().forEach(w =>
        w.webContents.send("cocina-actualizada")
      );
      io.emit("cocina-actualizada");

      return { ok: true };
    } catch (err) {
      console.error("❌ cocina-agregar-comentario", err);
      return { ok: false };
    }
  });


  // =====================================================
  // 🍳 COCINA — RUTAS WEB (EXPRESS)
  // =====================================================

  // 📤 obtener pedidos de cocina (WEB)
  appWeb.get("/cocina/pedidos", async (req, res) => {
    try {
      const pedidos = await CocinaPedido.find({})
        .sort({ updatedAt: 1 })
        .lean();

      res.json(pedidos);
    } catch (err) {
      console.error("❌ GET /cocina/pedidos", err);
      res.status(500).json([]);
    }
  });

  // 📥 recibir pedidos desde web (mesa / delivery)
  // =====================================================
  // 🍳 COCINA — RECIBIR PEDIDO (WEB)
  // 👉 CADA ENVÍO = PEDIDO NUEVO (NO SE REUTILIZA)
  // =====================================================
  appWeb.post("/cocina/recibir", async (req, res) => {
    try {
      const { tipo = "mesa", referencia, items = [], comentarios = [] } = req.body;

      if (!referencia || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ ok: false, error: "Payload inválido" });
      }

      // 🧠 NORMALIZAR ITEMS (asegurar flags)
      const itemsNormalizados = items.map(i => ({
        ...i,
        entregado: false
      }));

      // ✅ CREAR SIEMPRE UN PEDIDO NUEVO
      const pedido = new CocinaPedido({
        tipo,
        referencia,
        items: itemsNormalizados,
        comentarios: Array.isArray(comentarios) ? comentarios : [],
        listo: false,
        createdAt: new Date()
      });

      await pedido.save();

      // 🔔 AVISAR A TODOS (WEB + ELECTRON)
      io.emit("cocina-actualizada");
      BrowserWindow.getAllWindows().forEach(w =>
        w.webContents.send("cocina-actualizada")
      );

      res.json({ ok: true });
    } catch (err) {
      console.error("❌ POST /cocina/recibir", err);
      res.status(500).json({ ok: false });
    }
  });

  // =====================================================
  // 🍳 COCINA — MARCAR ITEM ENTREGADO (WEB)
  // =====================================================
  appWeb.post("/cocina/item-entregado", async (req, res) => {
    try {
      const { tipo, referencia, consumicion, agregados = [] } = req.body;

      if (!tipo || !referencia || !consumicion) {
        return res.status(400).json({ ok: false });
      }

      // 1️⃣ actualizar CocinaPedido
      await CocinaPedido.updateOne(
        {
          tipo,
          referencia,
          "items.consumicion": consumicion,
          "items.entregado": false
        },
        {
          $set: {
            "items.$.entregado": true
          }
        }
      );

      // 2️⃣ si es mesa, reflejar en MesasActivas
      if (tipo === "mesa") {
        const numeroMesa = Number(referencia);
        const mesa = await MesasActivas.findOne({ numero: numeroMesa });

        if (mesa) {
          const fila = mesa.filas.find(f =>
            f.producto === consumicion &&
            JSON.stringify(f.agregados || []) === JSON.stringify(agregados || [])
          );

          if (fila) {
            fila.cantidades.enviadas = Math.min(
              fila.cantidades.total,
              (fila.cantidades.enviadas || 0) + 1
            );
            mesa.markModified("filas");
            await mesa.save();
          }
        }
      }

      // 🔔 avisar a todos
      io.emit("cocina-actualizada");

      res.json({ ok: true });
    } catch (err) {
      console.error("❌ POST /cocina/item-entregado", err);
      res.status(500).json({ ok: false });
    }
  });
  // =====================================================
  // 🍳 COCINA — MARCAR PEDIDO LISTO (WEB)
  // =====================================================
  appWeb.post("/cocina/pedido-listo", async (req, res) => {
    try {
      const { tipo, referencia } = req.body;

      if (!tipo || !referencia) {
        return res.status(400).json({ ok: false });
      }

      await CocinaPedido.updateOne(
        { tipo, referencia },
        { $set: { listo: true } }
      );

      // 🔔 avisar a todos
      io.emit("cocina-actualizada");

      res.json({ ok: true });
    } catch (err) {
      console.error("❌ POST /cocina/pedido-listo", err);
      res.status(500).json({ ok: false });
    }
  });


  // cocina cosas de ahi





  // =====================================================
  // 📅 MODELO RESERVA — ACTUALIZADO 2025
  // =====================================================
  const Reserva = mongoose.model(
    "Reserva",
    new mongoose.Schema(
      {
        nombreCliente: { type: String, required: true },

        // 📞 Número del cliente
        telefono: { type: String, default: "" },

        // 💵 Seña pagada
        senia: { type: Number, default: 0 },

        // 💳 Método de pago utilizado para la seña
        metodoPagoSenia: { type: String, default: "" },

        fecha: { type: String, required: true },   // ej: "2025-11-14 20:30"
        personas: { type: Number, default: 1 },
        alacarta: { type: Boolean, default: false },

        // 🎈 DECORACIÓN
        decoracion: {
          nombre: String,
          precio: Number,
        },

        // 🍱 COMBO
        combo: {
          nombre: String,
          precio: Number,
        },

        // 🧁 BOCADITOS
        bocaditosSalados: {
          type: [String],
          default: []
        },

        bocaditosDulces: {
          type: [String],
          default: []
        },

        // 📦 INCLUYE
        incluye: {
          type: [String],
          default: []
        },

        // 🎂 TORTA (solo combo 80k)
        torta: {
          type: String,
          default: ""
        },

        // 🧾 DESCRIPCIÓN COMPLETA DE CONSUMICIÓN
        descripcionConsumicion: {
          type: String,
          default: ""
        },

        // 🍽️ BUFFET
        bufet: {
          nombre: String,
          precio: Number,
        },

        notas: { type: String, default: "" },

        // 💰 Total de la reserva
        total: {
          type: Number,
          default: 0,
        },

        // ✔️ Estado: ¿ya fue pagada?
        pagado: {
          type: Boolean,
          default: false,
        }
      },
      {
        collection: "reservas",
        timestamps: true
      }
    )
  );




  // =====================================================
  // 📅 RESERVAS — OBTENER TODAS (solo NO pagadas) — FIX FINAL
  // =====================================================
  ipcMain.handle("obtenerReservas", async () => {
    try {
      const reservas = await Reserva.find({ pagado: false }).sort({ createdAt: -1 });

      return reservas.map(r => {
        const obj = r.toObject();

        // 🔥🔥🔥 Esta línea evita [object Object] y errores de ObjectId en el front
        obj._id = r._id.toString();

        return obj;
      });

    } catch (err) {
      console.error("❌ Error obteniendo reservas:", err);
      return [];
    }
  });


  // =====================================================
  // 📅 RESERVAS — AGREGAR
  // =====================================================
  ipcMain.handle("agregarReserva", async (event, data) => {
  try {
    const nueva = await Reserva.create(data);

    const obj = nueva.toObject();
    obj._id = nueva._id.toString();

    // 🔔 AVISAR A LA WEB QUE HAY CAMBIOS EN RESERVAS
    io.emit("reservas-actualizadas");

    return obj;

  } catch (err) {
    console.error("❌ Error agregando reserva:", err);
    return null;
  }
});



  // =====================================================
  // 📅 RESERVAS — ELIMINAR (VERSIÓN FINAL 2025)
  // =====================================================
ipcMain.handle("eliminarReserva", async (event, id) => {
  try {
    const realId = String(id).trim();

    if (!realId || realId.length !== 24) {
      console.error("❌ ID inválido recibido en eliminarReserva:", id);
      return { ok: false };
    }

    await Reserva.findByIdAndDelete(realId);

    // 🔔 AVISAR A LA WEB QUE HAY CAMBIOS EN RESERVAS
    io.emit("reservas-actualizadas");

    return { ok: true };

  } catch (err) {
    console.error("❌ Error eliminando reserva:", err);
    return { ok: false };
  }
});



  // =====================================================
  // 📅 RESERVAS — MARCAR COMO PAGADA (YA NO TIRA CASTERROR)
  // =====================================================
  ipcMain.handle("marcarReservaPagada", async (event, id) => {
  try {
    const realId = String(id).trim();

    if (!realId || realId.length !== 24) {
      console.error("❌ ID inválido recibido en marcarReservaPagada:", id);
      return { ok: false };
    }

    await Reserva.findByIdAndUpdate(realId, { pagado: true });

    // 🔔 AVISAR A LA WEB QUE HAY CAMBIOS EN RESERVAS
    io.emit("reservas-actualizadas");

    return { ok: true };

  } catch (err) {
    console.error("❌ Error pagando reserva:", err);
    return { ok: false };
  }
});



ipcMain.handle("enviar-cierre-reserva", async (event, data) => {
    try {
      console.log("📥 [MAIN] Recibí cierre de RESERVA:", data);

      if (ventanaPrincipal) {
        ventanaPrincipal.webContents.send("nueva-reserva-cierre", {
          ...data,
          tipo: "reserva"
        });
      } else {
        console.error("❌ ventanaPrincipal no está definida");
      }

      return { ok: true };

    } catch (err) {
      console.error("❌ Error procesando cierre de reserva:", err);
      return { ok: false };
    }
  });


  // =====================================================
  // 🖨️ IMPRESIÓN DIRECTA: HTML → IMPRESORA (SIN EDGE)
  // ===============================================
  // 🖨️ HANDLER FINAL: LOGO ESC/POS + HTML NORMAL
  // ===============================================
  // =====================================================
  // 🖨️ IMPRIMIR HTML DIRECTO (TICKET / MESA)
  // =====================================================
  ipcMain.handle("imprimirHTMLDirecto", async (_event, html) => {
    console.log("🖨️ [MAIN] Pedido de impresión recibido");

    let win;

    try {
      win = new BrowserWindow({
        show: false,
        webPreferences: {
          offscreen: true
        }
      });

      await win.loadURL(
        `data:text/html;charset=utf-8,${encodeURIComponent(html)}`
      );

      const printers = await win.webContents.getPrintersAsync();

      const epson = printers.find(p =>
        p.name.toLowerCase().includes("epson")
      );

      if (!epson) {
        console.error("❌ No se encontró impresora Epson");
        win.close();
        return { ok: false, error: "Impresora Epson no encontrada" };
      }

      console.log("🖨️ Imprimiendo en:", epson.name);

      return await new Promise(resolve => {
        win.webContents.print(
          {
            silent: true,
            printBackground: true,
            deviceName: epson.name
          },
          (success, failureReason) => {
            win.close();
            resolve({
              ok: success,
              error: success ? null : failureReason
            });
          }
        );
      });

    } catch (err) {
      if (win) win.close();
      console.error("❌ Error imprimiendo HTML:", err);
      return { ok: false, error: err.message };
    }
  });










  // =====================================================
  // 🌐 WEB — LISTAR (solo NO pagadas)
  // =====================================================
  appWeb.get("/api/reservas", async (req, res) => {
    try {
      const reservas = await Reserva.find({ pagado: false }).sort({ createdAt: -1 });
      res.json(reservas);
    } catch (err) {
      console.error("❌ Error obteniendo reservas (WEB):", err);
      res.json([]);
    }
  });


  // =====================================================
  // 🌐 WEB — ELIMINAR (si querés usarlo)
  // =====================================================
// =====================================================
// 🌐 WEB — ELIMINAR (si querés usarlo)
// =====================================================
appWeb.delete("/api/reservas/:id", async (req, res) => {
  try {
    await Reserva.findByIdAndDelete(req.params.id);

    // 🔔 AVISAR A TODOS LOS CLIENTES WEB QUE CAMBIARON LAS RESERVAS
    io.emit("reservas-actualizadas");

    res.json({ ok: true });
  } catch (err) {
    console.error("❌ Error eliminando reserva (WEB):", err);
    res.json({ ok: false });
  }
});



  // =====================PARTE 2================================
  // ==================================================================
  // 🔥🔥 CIERRE DE CAJA — PC + WEB + MONGO (VERSIÓN FINAL 2025) 🔥🔥
  // ==================================================================
  // =====================================================
  // 🟣 LISTAR CIERRES — SOLO FECHAS (WEB + ELECTRON)
  // =====================================================

  // 🌐 WEB (para móviles / navegador)
  appWeb.get("/api/cierres/fechas", async (req, res) => {
    try {
      const cierres = await CierreCaja.find().select("fecha").sort({ fecha: -1 });
      res.json(cierres); // devuelve [{fecha: "..."}]
    } catch (err) {
      console.error("❌ Error obteniendo fechas:", err);
      res.json([]);
    }
  });

  // 🖥️ ELECTRON (para select en cierredecaja.js)
  ipcMain.handle("obtener-fechas-cierres", async () => {
    try {
      // 👉 solo cierres YA cerrados (no el cierre activo)
      const cierres = await CierreCaja.find({ cerrado: true })
        .select("fecha")
        .sort({ fecha: -1 })
        .lean();

      return cierres.map(c => c.fecha).filter(Boolean);
    } catch (err) {
      console.error("❌ Error obteniendo fechas (IPC):", err);
      return [];
    }
  });

ipcMain.handle("obtener-cierre-del-dia", async (_e, fecha) => {
  try {

    if (!fecha) return { ok: false };

    const corte = new Date(2026, 1, 6);

    const cierre = await CierreCaja.findOne({
      fecha: fecha,
      createdAt: { $gte: corte }
    }).lean();

    // 👇 IMPORTANTE
    // Si no existe, NO es error.
    if (!cierre) {
      return { ok: true, cierre: null };
    }

    return { ok: true, cierre };

  } catch (err) {
    console.error("❌ Error obtener-cierre-del-dia:", err);
    return { ok: false };
  }
});

  console.log("🟣 Canal enviar-cierre-mesa ACTIVADO");

  // =====================================================
  // 🟣 1) ELECTRON → RECIBE UNA MESA CERRADA
  // =====================================================
  ipcMain.on("enviar-cierre-mesa", async (event, data) => {
    try {
      const fecha = data?.fecha || new Date().toLocaleDateString("es-ES");

      const cierre = await obtenerOCrearCierreActivo(fecha);

      cierre.mesas.push(data);
      await cierre.save();

      // (opcional) notificar UI
      if (ventanaPrincipal) {
        ventanaPrincipal.webContents.send("nueva-mesa-cierre", data);
      }

      console.log("💾 Mesa guardada en CierreCaja:", fecha);
    } catch (err) {
      console.error("❌ Error enviar-cierre-mesa:", err);
    }
  });

  // =====================================================
  // 🟣 DELIVERY → ENVIAR AL CIERRE (RAM, igual que mesas)
  // =====================================================
  ipcMain.on("enviar-cierre-delivery", async (event, data) => {
    try {
      const fecha = data?.fecha || new Date().toLocaleDateString("es-ES");

      const cierre = await obtenerOCrearCierreActivo(fecha);

      cierre.mesas.push({ ...data, tipo: "delivery" });
      await cierre.save();

      if (ventanaPrincipal) {
        ventanaPrincipal.webContents.send("nueva-mesa-cierre", {
          ...data,
          tipo: "delivery"
        });
      }

      console.log("💾 Delivery guardado en CierreCaja:", fecha);
    } catch (err) {
      console.error("❌ Error enviar-cierre-delivery:", err);
    }
  });



  ipcMain.on("cerrar-mesa-desde-monitor", (event, numeroMesa) => {
    console.log("🟣 Mesa cerrada desde Monitor:", numeroMesa);

    // 1️⃣ Avisar a la Web
    io.emit("mesa-cerrada", numeroMesa);

    // 2️⃣ Borrar del cache
    delete mesasCache[numeroMesa];

    // 3️⃣ Actualizar monitor
    if (ventanaPrincipal)
      ventanaPrincipal.webContents.send("mesas-sync", mesasCache);

    console.log("🧹 Mesa eliminada en webs (desde Monitor):", numeroMesa);
  });




  // =====================================================
  // 🌐 WEB — OBTENER MESAS ABIERTAS POR USUARIO (RML)
  // =====================================================
  appWeb.get("/api/mesas/abiertas", async (req, res) => {
    try {
      const { usuario } = req.query;

      if (!usuario) {
        return res.json([]);
      }

      const mesas = await Mesa.find({
        usuario,
        estado: "abierta"
      })
        .sort({ createdAt: 1 })
        .lean();

      res.json(mesas);

    } catch (err) {
      console.error("❌ Error obteniendo mesas abiertas:", err);
      res.json([]);
    }
  });


  // =====================================================
  // 🟣 3) WEB → OBTENER MESAS (RAM)
  // =====================================================
  appWeb.get("/api/cierre/mesas", (req, res) => {
    res.json(JSON.parse(JSON.stringify(mesasCerradas)));
  });



  // 🔵 OBTENER CIERRES (HISTÓRICO) — DESDE MONGO
  // =====================================================
  ipcMain.handle("obtener-cierres", async () => {
    try {
      const cierres = await CierreCaja.find()
        .sort({ createdAt: -1 })
        .lean();

      return cierres;
    } catch (err) {
      console.error("❌ Error obteniendo cierres:", err);
      return [];
    }
  });


  ipcMain.handle("guardar-mesa-en-cierre-activo", async (_e, data) => {
    try {
      const fecha = data?.fecha;
      if (!fecha) {
        return { ok: false, error: "Falta fecha en la mesa" };
      }

      const cierre = await CierreCaja.findOne({ fecha, cerrado: false });
      if (!cierre) {
        return { ok: false, error: "No hay cierre activo para esa fecha" };
      }

      cierre.mesas.push(data);
      await cierre.save();

      return { ok: true, cierre: cierre.toObject() };
    } catch (err) {
      console.error("❌ Error guardar-mesa-en-cierre-activo:", err);
      return { ok: false, error: err.message };
    }
  });



  // =====================================================
  // 🟣 5) GUARDAR CAJA INICIAL
  // =====================================================
  ipcMain.handle("guardar-caja-inicial", async (event, datos) => {
    try {
      const fecha = datos.fecha;
      const monto = Number(datos.cajaInicial || 0);

      const cierre = await obtenerOCrearCierreActivo(fecha);
      cierre.cajaInicial = monto;

      await cierre.save();

      return { ok: true, cierre: cierre.toObject() };
    } catch (err) {
      console.error("❌ Error guardar-caja-inicial:", err);
      return { ok: false };
    }
  });

  //
  ipcMain.handle("guardar-retiro", async (event, datos) => {
    try {
      const fecha = datos?.fecha;
      const monto = Number(datos?.monto || 0);
      const descripcion = String(datos?.descripcion || datos?.motivo || "").trim();

      if (!fecha || !monto || monto <= 0) {
        return { ok: false, error: "Datos inválidos" };
      }

      const cierre = await obtenerOCrearCierreActivo(fecha); // ✅ nombre correcto
      if (!cierre) {
        return { ok: false, error: "No hay cierre activo para esa fecha" };
      }

      cierre.retiros.push({ monto, descripcion });
      await cierre.save();

      return { ok: true, retiros: cierre.retiros };
    } catch (err) {
      console.error("❌ Error guardar-retiro:", err);
      return { ok: false, error: err.message };
    }
  });



  // 🟣 CERRAR CAJA DEL DÍA — FIX DEFINITIVO
  // =====================================================
  // =====================================================
  // =====================================================
  // 🟣 CERRAR CAJA DEL DÍA — VERSIÓN FINAL CON PAGOS
  // =====================================================
  ipcMain.handle("cerrar-caja-dia", async (event, resumen) => {
    try {
      const fecha = resumen?.fecha;
      if (!fecha) {
        return { ok: false, message: "Fecha inválida" };
      }

      const cierre = await CierreCaja.findOne({ fecha, cerrado: false });
      if (!cierre) {
        return { ok: false, message: "No hay cierre activo para este día" };
      }

      // 🔒 NO PISAR cajaInicial si ya existe en Mongo
      if (typeof cierre.cajaInicial !== "number" || cierre.cajaInicial <= 0) {
        if (typeof resumen.cajaInicial === "number" && resumen.cajaInicial > 0) {
          cierre.cajaInicial = resumen.cajaInicial;
        }
      }
      // ⛔️ Si ya había cajaInicial válida en Mongo, se preserva

      // Totales finales
      if (typeof resumen.totalEfectivo === "number") cierre.totalEfectivo = resumen.totalEfectivo;
      if (typeof resumen.totalQR === "number") cierre.totalQR = resumen.totalQR;
      if (typeof resumen.totalTransferencia === "number") cierre.totalTransferencia = resumen.totalTransferencia;
      if (typeof resumen.totalTarjeta === "number") cierre.totalTarjeta = resumen.totalTarjeta;
      if (typeof resumen.totalSinDefinir === "number") cierre.totalSinDefinir = resumen.totalSinDefinir;
      if (typeof resumen.totalGeneral === "number") cierre.totalGeneral = resumen.totalGeneral;
      if (typeof resumen.gananciaDelivery === "number") cierre.gananciaDelivery = resumen.gananciaDelivery;
      if (typeof resumen.gananciaReserva === "number") cierre.gananciaReserva = resumen.gananciaReserva;

      cierre.cerrado = true;
      await cierre.save();

      console.log("🔒 Cierre del día finalizado (cajaInicial protegida):", fecha);

      return { ok: true, cierre: cierre.toObject() };
    } catch (err) {
      console.error("❌ Error cerrar-caja-dia:", err);
      return { ok: false, error: err.message };
    }
  });



  // =====================================================
  // 🟣 GANANCIAS MENSUALES
  // =====================================================
  ipcMain.handle("ganancias-mes", async (event, { mes, anio }) => {
    try {
      // mes: 1–12, anio: 2025 etc.
      if (!mes || !anio) return { ok: false, message: "Datos inválidos" };

      // Formato de fecha guardado: "14/11/2025"
      const cierres = await CierreCaja.find();

      let total = 0;
      let totalDelivery = 0;
      let totalReserva = 0;

      cierres.forEach(c => {
        const [d, m, a] = c.fecha.split("/").map(Number);

        if (m === mes && a === anio) {
          total += c.totalGeneralNeto || c.totalGeneral || 0;
          totalDelivery += c.gananciaDelivery || 0;
          totalReserva += c.gananciaReserva || 0;
        }
      });

      return {
        ok: true,
        totalMes: total,
        deliveryMes: totalDelivery,
        reservaMes: totalReserva
      };

    } catch (err) {
      console.error("❌ Error ganancias mes:", err);
      return { ok: false };
    }
  });


  // =====================================================
  // 🟣 GANANCIAS SEMANALES (según fecha dada)
  // =====================================================
  ipcMain.handle("ganancias-semana", async (event, fechaStr) => {
    try {
      if (!fechaStr) return { ok: false, message: "Fecha inválida" };

      const [dia, mes, anio] = fechaStr.split("/").map(Number);
      const fecha = new Date(anio, mes - 1, dia);

      // Encontrar lunes de esa semana
      const diaSemana = fecha.getDay(); // 0=domingo
      const diferenciaALunes = diaSemana === 0 ? -6 : 1 - diaSemana;

      const lunes = new Date(fecha);
      lunes.setDate(fecha.getDate() + diferenciaALunes);

      const domingo = new Date(lunes);
      domingo.setDate(lunes.getDate() + 6);

      function enRango(fStr) {
        const [d, m, a] = fStr.split("/").map(Number);
        const f = new Date(a, m - 1, d);
        return f >= lunes && f <= domingo;
      }

      const cierres = await CierreCaja.find();

      let total = 0;
      let totalDelivery = 0;
      let totalReserva = 0;

      cierres.forEach(c => {
        if (enRango(c.fecha)) {
          total += c.totalGeneralNeto || c.totalGeneral || 0;
          totalDelivery += c.gananciaDelivery || 0;
          totalReserva += c.gananciaReserva || 0;
        }
      });

      return {
        ok: true,
        semana: {
          lunes: lunes.toLocaleDateString("es-ES"),
          domingo: domingo.toLocaleDateString("es-ES"),
        },
        totalSemana: total,
        deliverySemana: totalDelivery,
        reservaSemana: totalReserva
      };

    } catch (err) {
      console.error("❌ Error ganancias semana:", err);
      return { ok: false };
    }
  });





  // =====================================================
  // 🟣 7) OBTENER CIERRE POR FECHA
  // =====================================================
  ipcMain.handle("obtener-cierre-dia", async (event, fecha) => {
    try {
      const cierre = await CierreCaja.findOne({ fecha });

      if (!cierre) return { ok: false, message: "No existe cierre para ese día" };

      return { ok: true, cierre: cierre.toObject() };
    } catch (err) {
      console.error("❌ Error obtener-cierre-dia:", err);
      return { ok: false };
    }
  });


  // 🚀 SERVIDOR WEB cas de ivan 
  /*
  const PORT = 3000;

  server
    .listen(PORT, "0.0.0.0", () => {
      console.log("Servidor web activo en 0.0.0.0:" + PORT);
      console.log("👉 Acceso local:  http://localhost:" + PORT);
      console.log("👉 Acceso red:    http://192.168.100.4:" + PORT);
    })
    .on("error", (err) => {
      if (err.code === "EADDRINUSE") {
        console.log("❗ Puerto 3000 ocupado. Usando puerto 3001...");
        server.listen(3001, "0.0.0.0", () => {
          console.log("Servidor alternativo activo en 0.0.0.0:3001");
          console.log("👉 Acceso red alternativo: http://192.168.100.4:3001");
        });
      } else {
        throw err;
      }
    });

 */
// =====================================================
// 📦 LÓGICA DE RED Y SERVIDOR — CREPPY (CON MODO DEBUG)
// =====================================================

console.log("🛠️ [DEBUG] Iniciando bloque de Red y Servidor...");

/**
 * 📡 Obtener IPs locales filtrando interfaces virtuales
 */
function obtenerIPsLocales() {
  console.log("🛠️ [DEBUG] Ejecutando obtenerIPsLocales()...");
  const nets = os.networkInterfaces();
  const ips = [];

  for (const name of Object.keys(nets)) {
    const nameLower = name.toLowerCase();
    if (nameLower.includes("vbox") || nameLower.includes("docker") || nameLower.includes("vmware")) {
      console.log(`   -- Saltando interfaz virtual: ${name}`);
      continue;
    }

    for (const net of nets[name]) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
        console.log(`   ++ IP detectada en ${name}: ${net.address}`);
      }
    }
  }
  return ips;
}

/**
 * 🎯 Determinar la IP principal
 */
function obtenerIPPrincipal() {
  console.log("🛠️ [DEBUG] Buscando IP Principal...");
  const ips = obtenerIPsLocales();
  const ipPrioritaria = ips.find(ip => 
    ip.startsWith("192.") || ip.startsWith("10.") || ip.startsWith("172.")
  );
  
  const finalIP = ipPrioritaria || ips[0] || "127.0.0.1";
  console.log(`🛠️ [DEBUG] IP elegida como principal: ${finalIP}`);
  return finalIP;
}

let ultimaIPConocida = "";

/**
 * 📤 Notificar IP al frontend
 */
function emitirIP(ip) {
  console.log(`🛠️ [DEBUG] Intentando emitir IP (${ip}) a las ventanas...`);
  if (!ip) return;
  const ventanas = BrowserWindow.getAllWindows();
  console.log(`🛠️ [DEBUG] Ventanas abiertas encontradas: ${ventanas.length}`);
  
  ventanas.forEach((w, index) => {
    try {
      w.webContents.send("ip-actualizada", ip);
      console.log(`   >> Enviado con éxito a ventana ${index}`);
    } catch (e) {
      console.error(`   !! Error enviando a ventana ${index}:`, e.message);
    }
  });
}

/**
 * 🔄 Verificar cambios de red
 */
function verificarCambioIP() {
  const ipActual = obtenerIPPrincipal();
  if (ipActual && ipActual !== ultimaIPConocida) {
    ultimaIPConocida = ipActual;
    console.log("🌐 Creppy: Cambio de red detectado:", ipActual);
    emitirIP(ipActual);
  }
}

// =====================================================
// 🚀 ARRANQUE DEL SERVIDOR
// =====================================================
const PUERTO_APP = 3000;

function levantarServidorCreppy(p) {
  console.log(`🛠️ [DEBUG] Intentando levantar server en puerto ${p}...`);
  
  // Usamos 'server' que ya fue creado arriba con Express/Socket.io
  server.listen(p, "0.0.0.0", () => {
    console.log(`🛠️ [DEBUG] CALLBACK EXITOSO: server.listen en puerto ${p}`);
    const ipActual = obtenerIPPrincipal();
    ultimaIPConocida = ipActual;
    console.log(`🚀 Servidor Creppy activo: http://${ipActual}:${p}`);

    setTimeout(() => {
      console.log("🛠️ [DEBUG] Ejecutando delay de 2s tras inicio de server...");
      emitirIP(ipActual);
    }, 2000);
  });
}

// Manejo de puerto ocupado
server.on("error", (err) => {
  console.log("🛠️ [DEBUG] ERROR DE SERVIDOR DETECTADO:");
  if (err.code === "EADDRINUSE") {
    console.log(`❗ Puerto ${PUERTO_APP} ocupado, saltando al 3001...`);
    levantarServidorCreppy(3001);
  } else {
    console.error("❌ Error crítico en servidor:", err);
  }
});

// Lanzamos el servidor
console.log("🛠️ [DEBUG] Llamando a levantarServidorCreppy inicial...");
levantarServidorCreppy(PUERTO_APP);

// Chequeo de red cada 10 segundos
console.log("🛠️ [DEBUG] Iniciando intervalo de verificación de IP...");
setInterval(verificarCambioIP, 10000);

// =====================================================
// 📩 RESPUESTA AL BOTÓN "BUSCAR IP" (IPC)
// =====================================================
console.log("🛠️ [DEBUG] Registrando ipcMain.handle('solicitar-ip-manual')...");
ipcMain.handle("solicitar-ip-manual", async () => { 
  console.log("🛠️ [DEBUG] EVENTO RECIBIDO: El frontend pidió IP manual");
  const ipActual = obtenerIPPrincipal();
  ultimaIPConocida = ipActual;
  console.log("🔍 Respuesta manual enviada al botón:", ipActual);
  return ipActual; 
});

console.log("🛠️ [DEBUG] Fin del archivo Main.js alcanzado.");