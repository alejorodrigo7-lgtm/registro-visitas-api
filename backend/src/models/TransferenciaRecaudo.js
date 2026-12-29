const mongoose = require('mongoose');

const transferenciaRecaudoSchema = new mongoose.Schema({
  usuarioOrigen: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  usuarioOrigenNombre: {
    type: String,
    required: true,
  },
  usuarioDestino: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  usuarioDestinoNombre: {
    type: String,
    default: '',
  },
  monto: {
    type: Number,
    required: true,
    min: 0,
  },
  tipo: {
    type: String,
    enum: ['TRANSFERENCIA', 'DEPOSITO'],
    required: true,
  },
  estado: {
    type: String,
    enum: ['PENDIENTE', 'ACEPTADO', 'RECHAZADO'],
    default: 'PENDIENTE',
  },
  datosDeposito: {
    valor: { type: Number, default: 0 },
    numeroDeposito: { type: String, default: '' },
    cuenta: { type: String, default: '' },
  },
  fecha: {
    type: Date,
    default: Date.now,
  },
  fechaDigitado: {
    type: String,
    default: '',
  },
  creadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  aceptadoPor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  fechaAceptacion: {
    type: Date,
    default: null,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

transferenciaRecaudoSchema.index({ fecha: -1 });
transferenciaRecaudoSchema.index({ estado: 1 });
transferenciaRecaudoSchema.index({ usuarioOrigen: 1 });

module.exports = mongoose.model('TransferenciaRecaudo', transferenciaRecaudoSchema);
