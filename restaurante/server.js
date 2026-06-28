// server.js
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bodyParser = require("body-parser");
const path = require("path");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// =====================================================
// 📦 MODELO MESA (DEFINIDO ANTES DE USARSE)
// =====================================================
const Mesa = mongoose.model(
  "Mesa",
  new mongoose.Schema(
    {
      numero: String,
      usuario: String,
      estado: {
        type: String,
        enum: ["abierta", "cerrada"],
        default: "abierta",
      },
      items: { type: Array, default: [] },
    },
    {
      collection: "mesas",
      timestamps: true,
    }
  )
);

// =====================================================
// 🔗 CONEXIÓN MONGODB
// =====================================================
mongoose
  .connect("mongodb://localhost:27017/restaurante", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(async () => {
    console.log("✅ MongoDB conectado");

    // 🧹 LIMPIEZA DE MESAS ABIERTAS AL INICIAR
    const result = await Mesa.updateMany(
      { estado: "abierta" },
      { $set: { estado: "cerrada" } }
    );

    console.log(`🧹 Mesas cerradas al iniciar: ${result.modifiedCount}`);
  })
  .catch((err) => {
    console.error("❌ Error MongoDB:", err);
  });

// =====================================================
// 🌐 SERVIR INDEX (WEB)
// =====================================================
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// =====================================================
// 📡 API BÁSICA
// =====================================================
app.post("/api/pedidos", (req, res) => {
  console.log("📦 Pedido recibido:", req.body);
  res.json({ ok: true });
});

app.post("/api/cierres", (req, res) => {
  console.log("💰 Cierre recibido:", req.body);
  res.json({ ok: true });
});

app.post("/api/comentarios", (req, res) => {
  console.log("💬 Comentario recibido:", req.body);
  res.json({ ok: true });
});

// =====================================================
// 🚀 INICIAR SERVIDOR (RED + LOCAL)
// =====================================================
const PORT = 3000;

app.listen(PORT, "0.0.0.0", () => {
  console.log("Servidor web activo en 0.0.0.0:" + PORT);
  console.log("👉 Acceso local: http://localhost:" + PORT);
  console.log("👉 Acceso red:   http://192.168.100.134:" + PORT);
});
