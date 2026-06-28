// producto.model.js
const mongoose = require("mongoose");

const productoSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true },
    precioVenta: { type: Number, required: true },
    activo: { type: Boolean, default: true }
  },
  { collection: "productos" } // 👈 usa la colección existente
);

module.exports = mongoose.model("Producto", productoSchema);
