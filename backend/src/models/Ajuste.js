const mongoose = require('mongoose');

const ajusteSchema = new mongoose.Schema({
  cliente: {
    numeroDocumento: { type: String, required: true, index: true },
    nombre:          { type: String, required: true },
    barrio:          { type: String, default: '' },
    direccion:       { type: String, default: '' },
    telefono:        { type: String, default: '' }
  },
  adminAsignado: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    nombre: { type: String, default: '' },
    rol:    { type: String, default: '' }
  },
  valorAjuste: {
    type: Number,
    required: true,
    min: [0, 'El valor del ajuste debe ser positivo']
  },
  motivoAjuste: {
    type: String,
    required: true,
    trim: true
  },
  estado: {
    type: String,
    enum: ['SUBIDO', 'APROBADO', 'DENEGADO'],
    default: 'SUBIDO',
    index: true
  },
  notaAprobacion: { type: String, default: '' },
  notaDenegacion: { type: String, default: '' },
  creadoPor: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    nombre: { type: String, default: '' },
    rol:    { type: String, default: '' }
  },
  revisadoPor: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    nombre: { type: String, default: '' },
    rol:    { type: String, default: '' },
    fecha:  { type: Date }
  }
}, { timestamps: true });

module.exports = mongoose.model('Ajuste', ajusteSchema);

