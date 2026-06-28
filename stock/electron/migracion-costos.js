// ===========================================
// 🛠️ MIGRACIÓN DE COSTOS DESDE INSUMOS
// Ejecutar una sola vez:
// node migracion-costos.js
// ===========================================

const mongoose = require("mongoose");

// 🔌 Conexión
const MONGO_URI = "mongodb://localhost:27017/restaurante";

// ===============================
// 📦 MODELO PRODUCTO (MISMO QUE USÁS)
// ===============================
const productoSchema = new mongoose.Schema(
  {
    nombre: String,
    categoria: String,
    insumos: [
      {
        insumoId: mongoose.Schema.Types.ObjectId,
        nombre: String,
        unidad: String,
        cantidad: Number,
        costo: Number
      }
    ],
    costoInsumos: Number,
    costoOperativo: Number,
    costoFijo: Number,
    costoManoObra: Number,
    costoTotalProduccion: Number,
    precioVenta: Number,
    activo: Boolean
  },
  { timestamps: true }
);

const Producto = mongoose.model("Producto", productoSchema);

// ===============================
// 🚀 MIGRACIÓN
// ===============================
async function migrarCostosDesdeInsumos() {
  try {
    console.log("🚀 Iniciando migración REAL de costos...");

    const productos = await Producto.find({});

    const COSTO_OPERATIVO = 0.13;
    const COSTO_FIJO = 0.17;
    const COSTO_MANO_OBRA = 0.20;

    let actualizados = 0;

    for (const p of productos) {

      if (!Array.isArray(p.insumos) || p.insumos.length === 0) {
        continue;
      }

      // 🔹 Recalcular desde insumos reales
      const totalInsumos = p.insumos.reduce((acc, ins) => {
        return acc + (Number(ins.costo) || 0);
      }, 0);

      const costoOperativo = totalInsumos * COSTO_OPERATIVO;
      const costoFijo = totalInsumos * COSTO_FIJO;
      const costoManoObra = totalInsumos * COSTO_MANO_OBRA;

      const costoTotalProduccion =
        totalInsumos +
        costoOperativo +
        costoFijo +
        costoManoObra;

      p.costoInsumos = totalInsumos;
      p.costoOperativo = costoOperativo;
      p.costoFijo = costoFijo;
      p.costoManoObra = costoManoObra;
      p.costoTotalProduccion = costoTotalProduccion;

      await p.save();
      actualizados++;
    }

    console.log(`✅ Migración finalizada. Productos actualizados: ${actualizados}`);

  } catch (err) {
    console.error("❌ Error en migración:", err);
  }
}

// ===============================
// ▶️ EJECUCIÓN
// ===============================
mongoose.connect(MONGO_URI)
  .then(async () => {
    console.log("✅ Mongo conectado");

    await migrarCostosDesdeInsumos();

    console.log("🏁 Proceso finalizado correctamente");
    process.exit();
  })
  .catch(err => {
    console.error("❌ Error Mongo:", err);
  });