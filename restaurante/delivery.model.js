const mongoose = require("mongoose");

// =====================================================
// 🛵 DELIVERY MODEL
// Igual estructura que Mesa
// =====================================================

const DeliverySchema = new mongoose.Schema(
  {
    numero: {
      type: Number,
      required: true,
      unique: true
      // ej: 1, 2, 3 (Delivery 1, Delivery 2, etc.)
    },

    // nombre lógico opcional
    // ej: "Juan Pérez", "Pedido WhatsApp", "PedidosYa"
    nombre: {
      type: String,
      default: ""
    },

    // siempre delivery, pero se deja igual que Mesa
    sector: {
      type: String,
      default: "delivery"
    },

    // no aplica mucho, pero se mantiene igual
    capacidad: {
      type: Number,
      default: 1
    },

    activa: {
      type: Boolean,
      default: true
    },

    // 🆕 métodos de pago usados en el delivery
    // (se completa al cerrar)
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
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model("Delivery", DeliverySchema);
