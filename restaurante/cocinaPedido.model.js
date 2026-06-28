// =====================================================
// 🍳 COCINA PEDIDO — MODELO MONGO
// Memoria persistente de cocina (mesas + delivery)
// =====================================================

const mongoose = require("mongoose");

// ===============================
// 🧾 ITEM DE COCINA
// ===============================
const ItemCocinaSchema = new mongoose.Schema(
  {
    consumicion: {
      type: String,
      required: true,
      trim: true
    },

    cantidad: {
      type: Number,
      required: true,
      min: 1
    },

    agregados: {
      type: [String],
      default: []
    },

    entregado: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

// ===============================
// 🧾 COMENTARIOS DE COCINA
// ===============================
const ComentarioSchema = new mongoose.Schema(
  {
    usuario: {
      type: String,
      default: "Cocina"
    },

    comentario: {
      type: String,
      required: true
    },

    fecha: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

// ===============================
// 🍽️ PEDIDO DE COCINA (MESA / DELIVERY)
// ===============================
const CocinaPedidoSchema = new mongoose.Schema(
  {
    // "mesa" | "delivery"
    tipo: {
      type: String,
      enum: ["mesa", "delivery"],
      default: "mesa"
    },

    // "14" | "DELIVERY 1"
    referencia: {
      type: String,
      required: true,
      index: true
    },

    // items del pedido
    items: {
      type: [ItemCocinaSchema],
      default: []
    },

    // comentarios cocina
    comentarios: {
      type: [ComentarioSchema],
      default: []
    },

    // pedido completo listo
    listo: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true // createdAt / updatedAt
  }
);

// ===============================
// 🔑 ÍNDICE ÚNICO (tipo + referencia)
// ===============================
CocinaPedidoSchema.index(
  { tipo: 1, referencia: 1 },
  { unique: true }
);

// ===============================
// 📦 EXPORT
// ===============================
module.exports = mongoose.model("CocinaPedido", CocinaPedidoSchema);
