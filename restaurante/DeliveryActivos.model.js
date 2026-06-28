const mongoose = require("mongoose");

const DeliveryActivosSchema = new mongoose.Schema(
  {
    numero: { type: Number, required: true, unique: true },
    filas: { type: Array, default: [] },
    pagos: { type: Array, default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("DeliveryActivos", DeliveryActivosSchema);
