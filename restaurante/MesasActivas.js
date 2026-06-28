const mongoose = require("mongoose");

const MesaActivaSchema = new mongoose.Schema({
  numero: {
    type: Number,
    required: true,
    unique: true,
  },

  estado: {
    type: String,
    enum: ["abierta", "cerrada"],
    default: "cerrada",
  },

  filas: {
    type: Array,
    default: [],
  },

  pagos: {
    type: Array,
    default: [],
  },

  usuario: {
    type: String,
    default: "",
  },

  // 🆕 NUEVO — controla los 17 minutos
  enviadoAt: {
    type: Date,
    default: null
  },

  ultimaActualizacion: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("MesasActivas", MesaActivaSchema);
