const mongoose = require("mongoose");

const InsumoSchema = new mongoose.Schema({
  nombre: { type: String, required: true, trim: true },
  unidad: { type: String, required: true, default: "Gr" },

  // Precio total del paquete (ej: Gs 6.370)
  precioCompra: { type: Number, required: true, default: 0 },

  // Cuánto trae el paquete (en gramos o unidades)
  cantidadComprada: { type: Number, required: true, default: 0 },

  // Cuánto se usó en recetas
  cantidadUsada: { type: Number, default: 0 },

  // Cuánto queda
  cantidadRestante: { type: Number, default: 0 },

  fechaCreacion: { type: String }
}, { timestamps: true });

module.exports = mongoose.model("Insumo", InsumoSchema);
