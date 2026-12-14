const Caja = require('../models/Caja');
const Deposito = require('../models/Deposito');
const User = require('../models/User');
const CuadreCaja = require('../models/CuadreCaja');
const emailService = require('../services/emailService');
const cloudinaryService = require('../services/cloudinaryService');

// ============================================
// 📊 FUNCIÓN AUXILIAR: Obtener saldo del día anterior (CORREGIDA)
// ============================================
async function obtenerSaldoDiaAnterior(zona, fecha) {
  try {
    const fechaParts = fecha.split('-');
    const year = parseInt(fechaParts[0]);
    const month = parseInt(fechaParts[1]) - 1;
    const day = parseInt(fechaParts[2]);
    
    const fechaObj = new Date(year, month, day);
    fechaObj.setDate(fechaObj.getDate() - 1);
    
    const yearAnterior = fechaObj.getFullYear();
    const monthAnterior = String(fechaObj.getMonth() + 1).padStart(2, '0');
    const dayAnterior = String(fechaObj.getDate()).padStart(2, '0');
    const fechaAnterior = `${yearAnterior}-${monthAnterior}-${dayAnterior}`;
    
    console.log(`📊 Buscando saldo anterior para ${zona} en fecha ${fechaAnterior}`);
    
    let cuadreAnterior = await CuadreCaja.findOne({ 
      zona, 
      fecha: fechaAnterior,
      cerrado: true 
    });
    
    if (cuadreAnterior) {
      console.log(`📊 Saldo del día anterior CERRADO (${fechaAnterior}): ${cuadreAnterior.saldoDisponible}`);
      return cuadreAnterior.saldoDisponible;
    }
    
    cuadreAnterior = await CuadreCaja.findOne({ 
      zona, 
      fecha: fechaAnterior 
    });
    
    if (cuadreAnterior) {
      console.log(`📊 Saldo del día anterior (${fechaAnterior}): ${cuadreAnterior.saldoDisponible}`);
      return cuadreAnterior.saldoDisponible;
    }
    
    const ultimoCuadre = await CuadreCaja.findOne({ 
      zona,
      fecha: { $lt: fechaAnterior },
      cerrado: true
    }).sort({ fecha: -1 });
    
    if (ultimoCuadre) {
      console.log(`📊 Saldo del último cuadre disponible (${ultimoCuadre.fecha}): ${ultimoCuadre.saldoDisponible}`);
      return ultimoCuadre.saldoDisponible;
    }
    
    console.log(`📊 No se encontró saldo anterior, usando 0`);
    return 0;
  } catch (error) {
    console.error('❌ Error obteniendo saldo anterior:', error);
    return 0;
  }
}

// ============================================
// INGRESO DE CAJA
// ============================================
exports.ingresarCaja = async (req, res) => {
  try {
    const { zona, fecha, saldoInicial, cobroOficina, cobroCoordinador, egresos } = req.body;

    if (!zona || !fecha || saldoInicial === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Zona, fecha y saldo inicial son obligatorios',
      });
    }

    const fechaInicio = new Date(fecha);
    fechaInicio.setHours(0, 0, 0, 0);
    const fechaFin = new Date(fecha);
    fechaFin.setHours(23, 59, 59, 999);

    const cajaExistente = await Caja.findOne({
      zona,
      fecha: { $gte: fechaInicio, $lte: fechaFin },
    });

    if (cajaExistente) {
      return res.status(400).json({
        success: false,
        message: 'Ya existe una caja para esta zona y fecha',
      });
    }

    const totalEgresos = egresos ? egresos.reduce((sum, e) => sum + (e.valor || 0), 0) : 0;
    const saldoFinal = (saldoInicial || 0) + (cobroOficina || 0) + (cobroCoordinador || 0) - totalEgresos;

    const caja = await Caja.create({
      zona,
      fecha: new Date(fecha),
      saldoInicial: saldoInicial || 0,
      cobroOficina: cobroOficina || 0,
      cobroCoordinador: cobroCoordinador || 0,
      egresos: egresos || [],
      saldoFinal,
      creadoPor: req.user._id,
      estado: 'ABIERTA',
    });

    await actualizarSaldoInicialSiguiente(zona, fecha, saldoFinal);

    res.status(201).json({
      success: true,
      message: 'Caja ingresada correctamente',
      data: caja,
    });
  } catch (error) {
    console.error('Error en ingresarCaja:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// OBTENER CAJA POR ZONA Y FECHA
// ============================================
exports.getCaja = async (req, res) => {
  try {
    const { zona, fecha } = req.query;

    if (!zona || !fecha) {
      return res.status(400).json({
        success: false,
        message: 'Zona y fecha son requeridos',
      });
    }

    const fechaInicio = new Date(fecha);
    fechaInicio.setHours(0, 0, 0, 0);
    const fechaFin = new Date(fecha);
    fechaFin.setHours(23, 59, 59, 999);

    const caja = await Caja.findOne({
      zona,
      fecha: { $gte: fechaInicio, $lte: fechaFin },
    }).populate('creadoPor', 'nombre email');

    res.json({
      success: true,
      data: caja || null,
    });
  } catch (error) {
    console.error('Error en getCaja:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// OBTENER SALDO DISPONIBLE
// ============================================
exports.getSaldoDisponible = async (req, res) => {
  try {
    const { zona } = req.query;

    if (!zona) {
      return res.status(400).json({
        success: false,
        message: 'Zona es requerida',
      });
    }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    const caja = await Caja.findOne({
      zona,
      fecha: { $lt: hoy },
    }).sort({ fecha: -1 });

    res.json({
      success: true,
      data: {
        saldoFinal: caja ? caja.saldoFinal : 0,
        fecha: caja ? caja.fecha : null,
      },
    });
  } catch (error) {
    console.error('Error en getSaldoDisponible:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// ACTUALIZAR SALDO INICIAL DEL DÍA SIGUIENTE
// ============================================
async function actualizarSaldoInicialSiguiente(zona, fecha, saldoFinal) {
  try {
    const fechaSiguiente = new Date(fecha);
    fechaSiguiente.setDate(fechaSiguiente.getDate() + 1);
    fechaSiguiente.setHours(0, 0, 0, 0);

    const fechaFin = new Date(fechaSiguiente);
    fechaFin.setHours(23, 59, 59, 999);

    const cajaSiguiente = await Caja.findOne({
      zona,
      fecha: { $gte: fechaSiguiente, $lte: fechaFin },
    });

    if (cajaSiguiente) {
      cajaSiguiente.saldoInicial = saldoFinal;
      cajaSiguiente.saldoFinal = saldoFinal + (cajaSiguiente.cobroOficina || 0) + (cajaSiguiente.cobroCoordinador || 0);
      await cajaSiguiente.save();
    }
  } catch (error) {
    console.error('Error actualizando saldo inicial siguiente:', error);
  }
}

// ============================================
// EDITAR CAJA (SOLO ADMIN)
// ============================================
exports.editarCaja = async (req, res) => {
  try {
    const { id } = req.params;
    const { saldoInicial, cobroOficina, cobroCoordinador, egresos } = req.body;

    const caja = await Caja.findById(id);
    if (!caja) {
      return res.status(404).json({
        success: false,
        message: 'Caja no encontrada',
      });
    }

    if (saldoInicial !== undefined) caja.saldoInicial = saldoInicial;
    if (cobroOficina !== undefined) caja.cobroOficina = cobroOficina;
    if (cobroCoordinador !== undefined) caja.cobroCoordinador = cobroCoordinador;
    if (egresos) caja.egresos = egresos;

    const totalEgresos = caja.egresos.reduce((sum, e) => sum + (e.valor || 0), 0);
    caja.saldoFinal = (caja.saldoInicial || 0) + (caja.cobroOficina || 0) + (caja.cobroCoordinador || 0) - totalEgresos;
    caja.updatedAt = new Date();

    await caja.save();

    res.json({
      success: true,
      message: 'Caja actualizada correctamente',
      data: caja,
    });
  } catch (error) {
    console.error('Error en editarCaja:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// BUSCAR CAJAS POR FECHA (SOLO ADMIN)
// ============================================
exports.buscarCajas = async (req, res) => {
  try {
    const { fecha, zona } = req.query;

    if (!fecha) {
      return res.status(400).json({
        success: false,
        message: 'Fecha es requerida',
      });
    }

    const fechaInicio = new Date(fecha);
    fechaInicio.setHours(0, 0, 0, 0);
    const fechaFin = new Date(fecha);
    fechaFin.setHours(23, 59, 59, 999);

    let query = { fecha: { $gte: fechaInicio, $lte: fechaFin } };
    if (zona) query.zona = zona;

    const cajas = await Caja.find(query)
      .populate('creadoPor', 'nombre email')
      .sort({ zona: 1 });

    res.json({
      success: true,
      data: cajas,
    });
  } catch (error) {
    console.error('Error en buscarCajas:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// DEPÓSITOS - SUBIR
// ============================================
exports.subirDeposito = async (req, res) => {
  try {
    const { zona, fecha, nombre, cuenta, observaciones, imagen } = req.body;

    if (!zona || !fecha || !nombre || !cuenta) {
      return res.status(400).json({
        success: false,
        message: 'Zona, fecha, nombre y cuenta son obligatorios',
      });
    }

    const deposito = await Deposito.create({
      zona,
      fecha: new Date(fecha),
      nombre,
      cuenta,
      observaciones: observaciones || '',
      imagen: imagen || '',
      creadoPor: req.user._id,
      estado: 'SUBIDO',
    });

    res.status(201).json({
      success: true,
      message: 'Depósito subido correctamente',
      data: deposito,
    });
  } catch (error) {
    console.error('Error en subirDeposito:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// DEPÓSITOS - REVISAR
// ============================================
exports.revisarDepositos = async (req, res) => {
  try {
    const { fecha, cuenta, zona } = req.query;

    let query = {};
    if (fecha) {
      const fechaInicio = new Date(fecha);
      fechaInicio.setHours(0, 0, 0, 0);
      const fechaFin = new Date(fecha);
      fechaFin.setHours(23, 59, 59, 999);
      query.fecha = { $gte: fechaInicio, $lte: fechaFin };
    }
    if (cuenta) query.cuenta = cuenta;
    if (zona) query.zona = zona;

    const depositos = await Deposito.find(query)
      .populate('creadoPor', 'nombre email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: depositos,
    });
  } catch (error) {
    console.error('Error en revisarDepositos:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// DEPÓSITOS - MARCAR REVISADO
// ============================================
exports.marcarDepositoRevisado = async (req, res) => {
  try {
    const { id } = req.params;

    const deposito = await Deposito.findById(id);
    if (!deposito) {
      return res.status(404).json({
        success: false,
        message: 'Depósito no encontrado',
      });
    }

    deposito.estado = 'REVISADO';
    deposito.updatedAt = new Date();
    await deposito.save();

    res.json({
      success: true,
      message: 'Depósito marcado como revisado',
      data: deposito,
    });
  } catch (error) {
    console.error('Error en marcarDepositoRevisado:', error);
    res.status(500).json({ message: error.message });
  }
};

// ============================================
// 📊 CUADRE DE CAJA - FUNCIONES PRINCIPALES
// ============================================

// Obtener cuadre por zona y fecha - CORREGIDO
exports.getCuadre = async (req, res) => {
  try {
    const { zona, fecha } = req.params;
    
    console.log(`📊 Buscando cuadre para ${zona} - ${fecha}`);
    
    let cuadre = await CuadreCaja.findOne({ zona, fecha });
    
    if (!cuadre) {
      console.log(`📊 No existe cuadre para ${zona} - ${fecha}, creando...`);
      
      const saldoAnterior = await obtenerSaldoDiaAnterior(zona, fecha);
      console.log(`📊 Saldo anterior obtenido: ${saldoAnterior}`);
      
      cuadre = new CuadreCaja({
        zona,
        fecha,
        saldoInicial: saldoAnterior,
        saldoDisponible: saldoAnterior,
        creadoPor: req.user._id,
        cerrado: false,
        ingresos: [],
        pagos: [],
      });
      
      await cuadre.save();
      console.log(`📊 Cuadre CREADO para ${zona} - ${fecha} con saldo inicial: ${saldoAnterior}`);
    } else {
      console.log(`📊 Cuadre EXISTENTE para ${zona} - ${fecha}`);
      console.log(`📊 Saldo actual: ${cuadre.saldoDisponible}, Cerrado: ${cuadre.cerrado}`);
      console.log(`📊 Ingresos: ${cuadre.ingresos.length}, Pagos: ${cuadre.pagos.length}`);
      
      if (cuadre.cerrado) {
        console.log(`📊 Cuadre CERRADO - No se modifica`);
      } 
      else if (!cuadre.cerrado) {
          // Re-heredar saldo anterior SIEMPRE que el cuadre este abierto
          // (por si el cuadre del dia anterior se cerro DESPUES de crear este)
          console.log('Cuadre abierto, verificando herencia del dia anterior...');

          const saldoAnterior = await obtenerSaldoDiaAnterior(zona, fecha);
          console.log('Saldo anterior obtenido: ' + saldoAnterior);

          if (saldoAnterior !== cuadre.saldoInicial) {
            console.log('ACTUALIZANDO saldoInicial de ' + cuadre.saldoInicial + ' a ' + saldoAnterior);
            cuadre.saldoInicial = saldoAnterior;
            const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
            const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
            cuadre.saldoDisponible = saldoAnterior + totalIngresos - totalPagos;
            await cuadre.save();
            console.log('Cuadre ACTUALIZADO: saldoInicial=' + saldoAnterior + ', saldoDisponible=' + cuadre.saldoDisponible);
          } else {
            console.log('Saldo inicial ya correcto (' + saldoAnterior + ')');
          }
        } else {
          console.log('Cuadre CERRADO - No se modifica');
        }
      }

      res.json({
      success: true,
      data: cuadre,
    });
  } catch (error) {
    console.error('❌ Error getCuadre:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Agregar ingreso a un cuadre
exports.agregarIngreso = async (req, res) => {
  try {
    const { id } = req.params;
    const { tipo, monto, concepto } = req.body;
    
    console.log(`📊 Agregando ingreso al cuadre ${id}`);
    console.log(`📊 Tipo: ${tipo}, Monto: ${monto}`);
    
    const cuadre = await CuadreCaja.findById(id);
    if (!cuadre) {
      return res.status(404).json({
        success: false,
        message: 'Cuadre no encontrado',
      });
    }
    
    if (cuadre.cerrado) {
      return res.status(400).json({
        success: false,
        message: '⚠️ Este cuadre ya está CERRADO, no se pueden agregar más movimientos',
      });
    }
    
    cuadre.ingresos.push({
      tipo,
      monto,
      concepto: concepto || '',
      fecha: new Date(),
      usuario: req.user._id,
    });
    
    const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
    const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
    cuadre.saldoDisponible = cuadre.saldoInicial + totalIngresos - totalPagos;
    
    await cuadre.save();
    
    console.log(`✅ Ingreso agregado. Nuevo saldo: ${cuadre.saldoDisponible}`);
    
    res.json({
      success: true,
      message: 'Ingreso agregado correctamente',
      data: cuadre,
    });
  } catch (error) {
    console.error('❌ Error agregarIngreso:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Agregar egreso a un cuadre CON FOTO
exports.agregarPago = async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo, monto, descripcion, imagenBase64, motivoEgreso } = req.body;
    
    console.log(`📊 Agregando egreso al cuadre ${id}`);
    console.log(`📊 Monto: ${monto}`);
    console.log(`📊 Descripción: ${descripcion}`);
    console.log(`📊 Tiene imagen: ${!!imagenBase64}`);
    
    if (motivo !== 'EGRESO') {
      return res.status(400).json({
        success: false,
        message: 'Solo se permite EGRESO como motivo',
      });
    }

    const motivosValidos = ['NOMINA', 'DEPOSITOS', 'GASTO OPERATIVO', 'SERVICIOS BASICOS', 'CARRY', 'MATERIAL', 'OTROS'];
    if (!motivoEgreso || !motivosValidos.includes(motivoEgreso)) {
      return res.status(400).json({
        success: false,
        message: 'Debes seleccionar un motivo de egreso valido',
      });
    }
    
    if (!descripcion || descripcion.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Debes escribir una descripción para el egreso',
      });
    }
    
    const cuadre = await CuadreCaja.findById(id);
    if (!cuadre) {
      return res.status(404).json({
        success: false,
        message: 'Cuadre no encontrado',
      });
    }
    
    if (cuadre.cerrado) {
      return res.status(400).json({
        success: false,
        message: '⚠️ Este cuadre ya está CERRADO, no se pueden agregar más movimientos',
      });
    }
    
    // ✅ Subir imagen a Cloudinary si existe
    let imagenUrl = '';
    let imagenPublicId = '';
    
    if (imagenBase64) {
      try {
        console.log('📸 Subiendo imagen a Cloudinary...');
        // Convertir base64 a buffer
        const base64Data = imagenBase64.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(base64Data, 'base64');
        
        const result = await cloudinaryService.uploadImage(buffer, 'cuadre-egresos');
        imagenUrl = result.url;
        imagenPublicId = result.publicId;
        console.log(`✅ Imagen subida: ${imagenUrl}`);
      } catch (error) {
        console.error('❌ Error subiendo imagen:', error);
        // No falla el egreso si la imagen no se sube, solo se registra el error
      }
    }
    
    // ✅ Crear el pago con la imagen
    const nuevoPago = {
      motivo: 'EGRESO',
      motivoEgreso,
      monto,
      descripcion: descripcion.trim(),
      imagen: imagenUrl,
      imagenPublicId: imagenPublicId,
      fecha: new Date(),
      usuario: req.user._id,
    };
    
    cuadre.pagos.push(nuevoPago);
    
    const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
    const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
    cuadre.saldoDisponible = cuadre.saldoInicial + totalIngresos - totalPagos;
    
    await cuadre.save();
    
    console.log(`✅ Egreso agregado. Nuevo saldo: ${cuadre.saldoDisponible}`);
    
    res.json({
      success: true,
      message: 'Egreso agregado correctamente',
      data: cuadre,
    });
  } catch (error) {
    console.error('❌ Error agregarPago:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Cerrar cuadre del día para una zona
// ============================================
// RECALCULAR CUADRES POSTERIORES ABIERTOS
// ============================================
async function recalcularCuadresPosteriores(zona, fechaCierre) {
  const resultado = { actualizados: 0, detalles: [] };

  const posteriores = await CuadreCaja.find({
    zona,
    fecha: { $gt: fechaCierre },
    cerrado: false,
  }).sort({ fecha: 1 });

  if (posteriores.length === 0) {
    console.log('[recalcularPosteriores] No hay cuadres abiertos posteriores para ' + zona);
    return resultado;
  }

  console.log('[recalcularPosteriores] ' + posteriores.length + ' cuadres abiertos posteriores para ' + zona);

  for (const c of posteriores) {
    const anterior = await CuadreCaja.findOne({
      zona,
      fecha: { $lt: c.fecha },
      cerrado: true,
    }).sort({ fecha: -1 });

    const saldoAnterior = anterior ? anterior.saldoDisponible : 0;

    if (saldoAnterior !== c.saldoInicial) {
      console.log('[recalcularPosteriores] ' + zona + ' ' + c.fecha + ': saldoInicial ' + c.saldoInicial + ' -> ' + saldoAnterior);

      c.saldoInicial = saldoAnterior;
      const totalIngresos = c.ingresos.reduce((sum, i) => sum + i.monto, 0);
      const totalPagos = c.pagos.reduce((sum, p) => sum + p.monto, 0);
      c.saldoDisponible = saldoAnterior + totalIngresos - totalPagos;

      await c.save();
      resultado.actualizados++;
      resultado.detalles.push({
        fecha: c.fecha,
        saldoInicialNuevo: saldoAnterior,
        saldoDisponibleNuevo: c.saldoDisponible,
      });
    } else {
      console.log('[recalcularPosteriores] ' + zona + ' ' + c.fecha + ': saldoInicial ya correcto (' + saldoAnterior + ')');
    }
  }

  return resultado;
}

exports.cerrarCuadre = async (req, res) => {
  try {
    const { id } = req.params;

    const cuadre = await CuadreCaja.findById(id);
    if (!cuadre) {
      return res.status(404).json({
        success: false,
        message: 'Cuadre no encontrado',
      });
    }

    if (cuadre.cerrado) {
      return res.status(400).json({
        success: false,
        message: 'Este cuadre ya esta cerrado',
      });
    }

    const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
    const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
    cuadre.saldoDisponible = cuadre.saldoInicial + totalIngresos - totalPagos;

    cuadre.cerrado = true;
    cuadre.fechaCierre = new Date();
    await cuadre.save();

    console.log('OK: Cuadre CERRADO para ' + cuadre.zona + ' - ' + cuadre.fecha);
    console.log('OK: Saldo Final: ' + cuadre.saldoDisponible);

    try {
      const resultado = await recalcularCuadresPosteriores(cuadre.zona, cuadre.fecha);
      console.log('[cerrarCuadre] Recalculados ' + resultado.actualizados + ' cuadres posteriores');
    } catch (err) {
      console.error('[cerrarCuadre] Error recalculando posteriores:', err);
    }

    res.json({
      success: true,
      message: 'Cuadre de ' + cuadre.zona + ' cerrado correctamente',
      data: cuadre,
    });
  } catch (error) {
    console.error('ERROR cerrarCuadre:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

function generarHTMLResumen(cuadres, fecha, nuevoIntento) {
  let resumen = `
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; color: #2D3436; }
        h2 { color: #6C5CE7; }
        h3 { color: #2D3436; margin-top: 20px; }
        h4 { color: #636E72; margin-top: 10px; margin-bottom: 5px; }
        table { border-collapse: collapse; width: 100%; margin: 10px 0; }
        td, th { padding: 8px; border: 1px solid #DFE6E9; }
        .total { font-weight: bold; background-color: #F0F0F0; }
        .ingreso { color: #00B894; }
        .egreso { color: #FF6B6B; }
        .sin-movimientos { color: #B2BEC3; font-style: italic; }
        hr { border: 1px solid #DFE6E9; margin: 20px 0; }
        .total-general { text-align: center; color: #6C5CE7; font-size: 20px; }
        .estado { font-weight: bold; }
        .cerrado { color: #00B894; }
        .detalle-movimientos { margin: 10px 0; padding: 10px; background-color: #F8F9FA; border-radius: 8px; }
        ul { margin: 5px 0; padding-left: 20px; }
        li { margin: 3px 0; }
        .footer { text-align: center; color: #636E72; font-size: 12px; margin-top: 20px; border-top: 1px solid #DFE6E9; padding-top: 20px; }
        .destinatarios { background-color: #E8F0FE; padding: 10px; border-radius: 8px; margin: 10px 0; }
        .imagen-egreso { max-width: 200px; max-height: 150px; border-radius: 8px; margin: 5px 0; border: 1px solid #DFE6E9; }
      </style>
    </head>
    <body>
      <h2>RESUMEN DE CAJA - ${fecha}</h2>
      <hr>
  `;

  let totalGeneral = 0;

  for (const cuadre of cuadres) {
    const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
    const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);

    let detalleIngresos = '';
    if (cuadre.ingresos && cuadre.ingresos.length > 0) {
      detalleIngresos = '<ul>';
      for (const ingreso of cuadre.ingresos) {
        detalleIngresos += `<li class="ingreso">+${ingreso.monto.toFixed(2)} - ${ingreso.tipo} ${ingreso.concepto ? `(${ingreso.concepto})` : ''}</li>`;
      }
      detalleIngresos += '</ul>';
    } else {
      detalleIngresos = '<p class="sin-movimientos">Sin ingresos</p>';
    }

    let detalleEgresos = '';
    if (cuadre.pagos && cuadre.pagos.length > 0) {
      detalleEgresos = '<ul>';
      for (const pago of cuadre.pagos) {
        const imagenHtml = pago.imagen ? `<br><img src="${pago.imagen}" class="imagen-egreso" />` : '';
        detalleEgresos += `<li class="egreso">-${pago.monto.toFixed(2)} - ${pago.descripcion || 'Sin descripcion'}${imagenHtml}</li>`;
      }
      detalleEgresos += '</ul>';
    } else {
      detalleEgresos = '<p class="sin-movimientos">Sin egresos</p>';
    }

    resumen += `
      <h3>${cuadre.zona}</h3>
      <table>
        <tr>
          <td><strong>Saldo Inicial:</strong></td>
          <td>${cuadre.saldoInicial.toFixed(2)}</td>
        </tr>
        <tr>
          <td><strong>Total Ingresos:</strong></td>
          <td class="ingreso">+${totalIngresos.toFixed(2)}</td>
        </tr>
        <tr>
          <td><strong>Total Egresos:</strong></td>
          <td class="egreso">-${totalPagos.toFixed(2)}</td>
        </tr>
        <tr class="total">
          <td><strong>Saldo Disponible:</strong></td>
          <td>${cuadre.saldoDisponible.toFixed(2)}</td>
        </tr>
      </table>

      <div class="detalle-movimientos">
        <h4>Detalle de Ingresos:</h4>
        ${detalleIngresos}

        <h4>Detalle de Egresos:</h4>
        ${detalleEgresos}
      </div>

      <p><span class="estado">Estado:</span> <span class="cerrado">CERRADO</span></p>
      <hr>
    `;

    totalGeneral += cuadre.saldoDisponible;
  }

  resumen += `
    <h3 class="total-general">TOTAL GENERAL: ${totalGeneral.toFixed(2)}</h3>

    <p class="footer">
      Este resumen incluye el detalle de todos los movimientos del dia<br>
      Sistema de Cuadre de Caja RA2P
    </p>
    </body>
    </html>
  `;

  return { html: resumen, totalGeneral };
}

// ============================================
// NUEVO ENDPOINT: Generar HTML del resumen (sin enviar)
// ============================================
exports.getResumenHTML = async (req, res) => {
  try {
    const { fecha } = req.body;

    if (!fecha) {
      return res.status(400).json({ success: false, message: 'La fecha es requerida' });
    }

    const zonas = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
    const cuadres = await Promise.all(
      zonas.map(zona => CuadreCaja.findOne({ zona, fecha }))
    );

    const zonasSinCuadre = [];
    const zonasNoCerradas = [];
    const zonasCerradas = [];

    for (let i = 0; i < zonas.length; i++) {
      if (!cuadres[i]) {
        zonasSinCuadre.push(zonas[i]);
      } else if (!cuadres[i].cerrado) {
        zonasNoCerradas.push(zonas[i]);
      } else {
        zonasCerradas.push(zonas[i]);
      }
    }

    if (zonasSinCuadre.length > 0 || zonasNoCerradas.length > 0) {
      let mensajeError = 'Para generar el reporte, TODAS las zonas deben estar CERRADAS.\n\n';

      if (zonasSinCuadre.length > 0) {
        mensajeError += 'Zonas SIN CUADRE: ' + zonasSinCuadre.join(', ') + '\n';
      }
      if (zonasNoCerradas.length > 0) {
        mensajeError += 'Zonas ABIERTAS: ' + zonasNoCerradas.join(', ') + '\n';
      }
      if (zonasCerradas.length > 0) {
        mensajeError += 'Zonas CERRADAS: ' + zonasCerradas.join(', ');
      }

      return res.status(400).json({
        success: false,
        message: mensajeError,
        data: { zonasSinCuadre, zonasNoCerradas, zonasCerradas },
      });
    }

    const intentos = cuadres.reduce((sum, c) => sum + (c.intentosCorreo || 0), 0);
    const nuevoIntento = intentos + 1;

    const { html, totalGeneral } = generarHTMLResumen(cuadres, fecha, nuevoIntento);

    res.json({
      success: true,
      data: {
        html,
        totalGeneral,
        fecha,
        intento: nuevoIntento,
      },
    });
  } catch (error) {
    console.error('Error en getResumenHTML:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.enviarCorreoResumen = async (req, res) => {
  try {
    const { fecha } = req.body;
    
    if (!fecha) {
      return res.status(400).json({
        success: false,
        message: 'La fecha es requerida',
      });
    }
    
    const zonas = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
    const cuadres = await Promise.all(
      zonas.map(zona => CuadreCaja.findOne({ zona, fecha }))
    );
    
    // ✅ Verificar que TODAS las zonas existan y estén cerradas
    const zonasSinCuadre = [];
    const zonasNoCerradas = [];
    const zonasCerradas = [];
    
    for (let i = 0; i < zonas.length; i++) {
      if (!cuadres[i]) {
        zonasSinCuadre.push(zonas[i]);
      } else if (!cuadres[i].cerrado) {
        zonasNoCerradas.push(zonas[i]);
      } else {
        zonasCerradas.push(zonas[i]);
      }
    }
    
    // ✅ Si hay zonas sin cuadre o no cerradas, mostrar mensaje claro
    if (zonasSinCuadre.length > 0 || zonasNoCerradas.length > 0) {
      let mensajeError = 'Para enviar el resumen, TODAS las zonas deben estar CERRADAS.\n\n';
      
      if (zonasSinCuadre.length > 0) {
        mensajeError += `❌ Zonas SIN CUADRE: ${zonasSinCuadre.join(', ')}\n`;
      }
      if (zonasNoCerradas.length > 0) {
        mensajeError += `❌ Zonas ABIERTAS: ${zonasNoCerradas.join(', ')}\n`;
      }
      if (zonasCerradas.length > 0) {
        mensajeError += `✅ Zonas CERRADAS: ${zonasCerradas.join(', ')}`;
      }
      
      return res.status(400).json({
        success: false,
        message: mensajeError,
        data: {
          zonasSinCuadre,
          zonasNoCerradas,
          zonasCerradas,
        },
      });
    }
    
    // ✅ ELIMINADA LA RESTRICCIÓN DE "YA ENVIADO" - Ahora se puede reenviar
    const intentos = cuadres.reduce((sum, c) => sum + (c.intentosCorreo || 0), 0);
    const nuevoIntento = intentos + 1;
    
    // ============================================
    // GENERAR RESUMEN HTML CON DETALLE DE MOVIMIENTOS
    // ============================================
    let resumen = `
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; color: #2D3436; }
          h2 { color: #6C5CE7; }
          h3 { color: #2D3436; margin-top: 20px; }
          h4 { color: #636E72; margin-top: 10px; margin-bottom: 5px; }
          table { border-collapse: collapse; width: 100%; margin: 10px 0; }
          td, th { padding: 8px; border: 1px solid #DFE6E9; }
          .total { font-weight: bold; background-color: #F0F0F0; }
          .ingreso { color: #00B894; }
          .egreso { color: #FF6B6B; }
          .sin-movimientos { color: #B2BEC3; font-style: italic; }
          hr { border: 1px solid #DFE6E9; margin: 20px 0; }
          .total-general { text-align: center; color: #6C5CE7; font-size: 20px; }
          .estado { font-weight: bold; }
          .cerrado { color: #00B894; }
          .detalle-movimientos { margin: 10px 0; padding: 10px; background-color: #F8F9FA; border-radius: 8px; }
          ul { margin: 5px 0; padding-left: 20px; }
          li { margin: 3px 0; }
          .footer { text-align: center; color: #636E72; font-size: 12px; margin-top: 20px; border-top: 1px solid #DFE6E9; padding-top: 20px; }
          .destinatarios { background-color: #E8F0FE; padding: 10px; border-radius: 8px; margin: 10px 0; }
          .imagen-egreso { max-width: 200px; max-height: 150px; border-radius: 8px; margin: 5px 0; border: 1px solid #DFE6E9; }
        </style>
      </head>
      <body>
        <h2>📊 RESUMEN DE CAJA - ${fecha}</h2>
        <hr>
    `;
    
    let totalGeneral = 0;
    
    for (const cuadre of cuadres) {
      const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
      const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
      
      // Detalle de ingresos
      let detalleIngresos = '';
      if (cuadre.ingresos && cuadre.ingresos.length > 0) {
        detalleIngresos = '<ul>';
        for (const ingreso of cuadre.ingresos) {
          detalleIngresos += `<li class="ingreso">📥 +$${ingreso.monto.toFixed(2)} - ${ingreso.tipo} ${ingreso.concepto ? `(${ingreso.concepto})` : ''}</li>`;
        }
        detalleIngresos += '</ul>';
      } else {
        detalleIngresos = '<p class="sin-movimientos">Sin ingresos</p>';
      }
      
      // Detalle de egresos con imágenes
      let detalleEgresos = '';
      if (cuadre.pagos && cuadre.pagos.length > 0) {
        detalleEgresos = '<ul>';
        for (const pago of cuadre.pagos) {
          const imagenHtml = pago.imagen ? `<br><img src="${pago.imagen}" class="imagen-egreso" />` : '';
          detalleEgresos += `<li class="egreso">📤 -$${pago.monto.toFixed(2)} - ${pago.descripcion || 'Sin descripción'}${imagenHtml}</li>`;
        }
        detalleEgresos += '</ul>';
      } else {
        detalleEgresos = '<p class="sin-movimientos">Sin egresos</p>';
      }
      
      resumen += `
        <h3>📍 ${cuadre.zona}</h3>
        <table>
          <tr>
            <td><strong>Saldo Inicial:</strong></td>
            <td>$${cuadre.saldoInicial.toFixed(2)}</td>
          </tr>
          <tr>
            <td><strong>Total Ingresos:</strong></td>
            <td class="ingreso">+$${totalIngresos.toFixed(2)}</td>
          </tr>
          <tr>
            <td><strong>Total Egresos:</strong></td>
            <td class="egreso">-$${totalPagos.toFixed(2)}</td>
          </tr>
          <tr class="total">
            <td><strong>Saldo Disponible:</strong></td>
            <td>$${cuadre.saldoDisponible.toFixed(2)}</td>
          </tr>
        </table>
        
        <div class="detalle-movimientos">
          <h4>📥 Detalle de Ingresos:</h4>
          ${detalleIngresos}
          
          <h4>📤 Detalle de Egresos:</h4>
          ${detalleEgresos}
        </div>
        
        <p><span class="estado">Estado:</span> <span class="cerrado">✅ CERRADO</span></p>
        <p><strong>Envíos totales:</strong> ${nuevoIntento}</p>
        <hr>
      `;
      
      totalGeneral += cuadre.saldoDisponible;
    }
    
    resumen += `
      <h3 class="total-general">💰 TOTAL GENERAL: $${totalGeneral.toFixed(2)}</h3>
      
      <div class="destinatarios">
        <p><strong>📧 Enviado a:</strong></p>
        <ul>
          <li>📧 alejorodrigo7@gmail.com</li>
          <li>📧 cordobaisabelag@gmail.com</li>
          <li>📧 isabellacordobag@hotmail.com</li>
        </ul>
      </div>
      
      <p class="footer">
        📧 Este resumen incluye el detalle de todos los movimientos del día (Envío #${nuevoIntento})<br>
        Enviado por: Sistema de Cuadre de Caja RAÍ²P
      </p>
      </body>
      </html>
    `;
    
    // ✅ ENVIAR CORREO A 3 DESTINATARIOS
    const destinatarios = [
      'alejorodrigo7@gmail.com',
      'cordobaisabelag@gmail.com',
      'isabellacordobag@hotmail.com'
    ];
    
    console.log(`📊 Enviando resumen a ${destinatarios.length} destinatarios...`);
    
    let enviados = 0;
    let errores = [];
    
    for (const destinatario of destinatarios) {
      try {
        await emailService.enviarCorreo({
          to: destinatario,
          subject: `📊 Resumen de Caja - ${fecha} (Con detalle de movimientos)`,
          html: resumen,
        });
        console.log(`✅ Correo enviado a: ${destinatario}`);
        enviados++;
      } catch (error) {
        console.error(`❌ Error enviando a ${destinatario}:`, error.message);
        errores.push({ destinatario, error: error.message });
        // No detenemos el proceso si un correo falla
      }
    }
    
    // ✅ ACTUALIZAR intentosCorreo (solo contador, NO bloquea)
    for (const cuadre of cuadres) {
      if (cuadre) {
        cuadre.enviadoCorreo = true;
        cuadre.intentosCorreo = nuevoIntento;
        cuadre.ultimoEnvioCorreo = new Date();
        await cuadre.save();
      }
    }
    
    console.log(`✅ Correo de resumen con detalle enviado para ${fecha} a ${enviados}/${destinatarios.length} destinatarios (Intento #${nuevoIntento})`);
    
    res.json({
      success: true,
      message: `Correo de resumen con detalle enviado a ${enviados}/${destinatarios.length} destinatarios (Intento #${nuevoIntento})`,
      data: { 
        totalGeneral, 
        fecha, 
        intento: nuevoIntento,
        destinatarios: destinatarios,
        enviados: enviados,
        errores: errores.length > 0 ? errores : undefined,
      },
    });
  } catch (error) {
    console.error('❌ Error enviarCorreoResumen:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Obtener resumen del día para las 3 zonas
exports.getResumenDia = async (req, res) => {
  try {
    const { fecha } = req.params;
    
    const zonas = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
    const cuadres = await Promise.all(
      zonas.map(zona => CuadreCaja.findOne({ zona, fecha }))
    );
    
    const resumen = cuadres.map((cuadre, index) => {
      if (!cuadre) {
        return {
          zona: zonas[index],
          existe: false,
          cerrado: false,
          saldoInicial: 0,
          saldoDisponible: 0,
          totalIngresos: 0,
          totalPagos: 0,
          ingresos: [],
          pagos: [],
          enviadoCorreo: false,
          intentosCorreo: 0,
        };
      }
      
      const totalIngresos = cuadre.ingresos.reduce((sum, i) => sum + i.monto, 0);
      const totalPagos = cuadre.pagos.reduce((sum, p) => sum + p.monto, 0);
      
      return {
        zona: cuadre.zona,
        existe: true,
        cerrado: cuadre.cerrado,
        saldoInicial: cuadre.saldoInicial,
        saldoDisponible: cuadre.saldoDisponible,
        totalIngresos,
        totalPagos,
        ingresos: cuadre.ingresos,
        pagos: cuadre.pagos,
        enviadoCorreo: cuadre.enviadoCorreo || false,
        intentosCorreo: cuadre.intentosCorreo || 0,
      };
    });
    
    res.json({
      success: true,
      data: resumen,
    });
  } catch (error) {
    console.error('❌ Error getResumenDia:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// ============================================
// GET /api/caja/egresos-por-sector
// Agrupa egresos por zona y motivo
// ============================================
exports.getEgresosPorSector = async (req, res) => {
  try {
    const { fechaInicio, fechaFin } = req.query;

    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({
        success: false,
        message: 'fechaInicio y fechaFin son requeridos (YYYY-MM-DD)',
      });
    }

    const cuadres = await CuadreCaja.find({
      fecha: { $gte: fechaInicio, $lte: fechaFin },
    }).lean();

    const zonas = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
    const motivos = ['NOMINA', 'DEPOSITOS', 'GASTO OPERATIVO', 'SERVICIOS BASICOS', 'CARRY', 'MATERIAL', 'OTROS'];

    const resultado = {};
    zonas.forEach(z => {
      resultado[z] = {
        porMotivo: {},
        totalEgresos: 0,
        totalCount: 0,
        totalCuadres: 0,
      };
    });

    let granTotal = 0;
    let granCount = 0;

    cuadres.forEach(cuadre => {
      const zona = cuadre.zona;
      if (!resultado[zona]) return;

      resultado[zona].totalCuadres++;

      (cuadre.pagos || []).forEach(pago => {
        const monto = Number(pago.monto) || 0;
        const motivo = pago.motivoEgreso || 'SIN MOTIVO';

        if (!resultado[zona].porMotivo[motivo]) {
          resultado[zona].porMotivo[motivo] = { total: 0, count: 0 };
        }
        resultado[zona].porMotivo[motivo].total += monto;
        resultado[zona].porMotivo[motivo].count++;
        resultado[zona].totalEgresos += monto;
        resultado[zona].totalCount++;
        granTotal += monto;
        granCount++;
      });
    });

    // Ordenar motivos: primero los 7 oficiales (si tienen datos), luego SIN MOTIVO
    Object.keys(resultado).forEach(z => {
      const ordenados = {};
      motivos.forEach(m => {
        if (resultado[z].porMotivo[m]) ordenados[m] = resultado[z].porMotivo[m];
      });
      if (resultado[z].porMotivo['SIN MOTIVO']) {
        ordenados['SIN MOTIVO'] = resultado[z].porMotivo['SIN MOTIVO'];
      }
      Object.keys(resultado[z].porMotivo).forEach(m => {
        if (!ordenados[m]) ordenados[m] = resultado[z].porMotivo[m];
      });
      resultado[z].porMotivo = ordenados;
    });

    res.json({
      success: true,
      data: {
        fechaInicio,
        fechaFin,
        zonas: resultado,
        granTotal,
        granCount,
      },
    });
  } catch (error) {
    console.error('Error en getEgresosPorSector:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// GET /api/caja/ingresos-vs-egresos
// Comparativo de ingresos vs egresos por zona
// ============================================
exports.getIngresosVsEgresos = async (req, res) => {
  try {
    const { fechaInicio, fechaFin } = req.query;

    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({
        success: false,
        message: 'fechaInicio y fechaFin son requeridos (YYYY-MM-DD)',
      });
    }

    // Cargar modelos necesarios
    const Visita = require('../models/Visita');
    const Transferencia = require('../models/Transferencia');
    const IngresoOficina = require('../models/IngresoOficina');
    const IngresoMensualManual = require('../models/IngresoMensualManual');

    // Mapeo de barrio a zona (igual que ingresoMensualController)
    const MAPA_BARRIOS = {
      'TOLA': ['TOLA 1', 'TOLA 2', 'LOMA GRANDE', 'EL DORADO'],
      'SAN JOSE DE CHILIBULO': ['SAN JOSE DE CHILIBULO', 'CHILIBULO'],
      'MAGDALENA': ['SANTA ANA', 'MAGDALENA', 'LA MAGDALENA', 'ATAHUALPA OCCIDENTAL', 'ATAHULPA OCCIDENTAL'],
    };
    const ZONAS_INGRESO = ['TOLA', 'SAN JOSE DE CHILIBULO', 'MAGDALENA'];
    const normalizar = (s) => String(s || '').trim().toUpperCase();
    const zonaDeBarrio = (barrio) => {
      const b = normalizar(barrio);
      if (!b) return null;
      for (const zona of ZONAS_INGRESO) {
        for (const key of MAPA_BARRIOS[zona]) {
          if (b === key || b.includes(key) || key.includes(b)) return zona;
        }
      }
      return null;
    };

    // Detectar si el rango es un mes completo
    const fechaIni = new Date(fechaInicio + 'T00:00:00.000Z');
    const fechaFinD = new Date(fechaFin + 'T23:59:59.999Z');
    const esMesCompleto =
      fechaIni.getUTCDate() === 1 &&
      fechaIni.getUTCMonth() === fechaFinD.getUTCMonth() &&
      fechaIni.getUTCFullYear() === fechaFinD.getUTCFullYear() &&
      fechaFinD.getUTCDate() === new Date(fechaIni.getUTCFullYear(), fechaIni.getUTCMonth() + 1, 0).getDate();

    // Acumuladores de ingresos por zona (nombres del ingreso mensual)
    const acumIng = {};
    ZONAS_INGRESO.forEach(z => {
      acumIng[z] = { cobrosVisitas: 0, transferencias: 0, oficinaTola: 0, otrasOficinas: 0, total: 0 };
    });

    if (esMesCompleto) {
      // Usar el ingreso mensual manual
      const mes = fechaIni.getUTCMonth() + 1;
      const anio = fechaIni.getUTCFullYear();
      const manual = await IngresoMensualManual.findOne({ mes, anio }).lean();
      if (manual && manual.zonas) {
        manual.zonas.forEach(z => {
          const zn = normalizar(z.zona);
          if (acumIng[zn]) {
            acumIng[zn].cobrosVisitas = Number(z.cobrosVisitas) || 0;
            acumIng[zn].transferencias = Number(z.transferencias) || 0;
            acumIng[zn].oficinaTola = Number(z.oficinaTola) || 0;
            acumIng[zn].otrasOficinas = Number(z.otrasOficinas) || 0;
            acumIng[zn].total = Number(z.totalZona) || 0;
          }
        });
      }
    } else {
      // Calcular por días desde las fuentes
      const visitas = await Visita.find({ fecha: { $gte: fechaIni, $lte: fechaFinD } })
        .select('monto barrio').lean();
      visitas.forEach(v => {
        const zona = zonaDeBarrio(v.barrio);
        if (zona) acumIng[zona].cobrosVisitas += Number(v.monto) || 0;
      });

      const transferencias = await Transferencia.find({
        fechaTransferencia: { $gte: fechaIni, $lte: fechaFinD },
        estado: { $ne: 'DENEGADA' },
      }).select('valor zonaSector').lean();
      transferencias.forEach(t => {
        const zona = normalizar(t.zonaSector);
        if (acumIng[zona]) acumIng[zona].transferencias += Number(t.valor) || 0;
      });

      const ingresosOf = await IngresoOficina.find({
        fecha: { $gte: fechaIni, $lte: fechaFinD },
      }).select('tipo valor zonaSector').lean();
      ingresosOf.forEach(i => {
        const valor = Number(i.valor) || 0;
        if (i.tipo === 'tola') {
          acumIng['TOLA'].oficinaTola += valor;
        } else if (i.tipo === 'otra') {
          const zona = normalizar(i.zonaSector);
          if (acumIng[zona]) acumIng[zona].otrasOficinas += valor;
        }
      });

      ZONAS_INGRESO.forEach(z => {
        acumIng[z].total = acumIng[z].cobrosVisitas + acumIng[z].transferencias + acumIng[z].oficinaTola + acumIng[z].otrasOficinas;
      });
    }

    // Egresos desde CuadreCaja
    const cuadres = await CuadreCaja.find({
      fecha: { $gte: fechaInicio, $lte: fechaFin },
    }).lean();

    const zonasCaja = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
    const resultado = {};
    zonasCaja.forEach(z => {
      resultado[z] = {
        ingresos: { total: 0, count: 0 },
        egresos: { total: 0, count: 0 },
        balance: 0,
        totalCuadres: 0,
      };
    });

    // Mapeo: nombre del cuadre -> nombre del ingreso mensual
    const MAPA_INGRESO_A_CAJA = {
      'TOLA': 'TOLA',
      'SAN JOSE DE CHILIBULO': 'CHILIBULO',
      'MAGDALENA': 'MAGDALENA',
    };

    // Asignar ingresos
    ZONAS_INGRESO.forEach(zIng => {
      const zCaja = MAPA_INGRESO_A_CAJA[zIng];
      if (resultado[zCaja]) {
        resultado[zCaja].ingresos.total = acumIng[zIng].total;
        resultado[zCaja].ingresos.count = 1; // indicador de que hay dato
      }
    });

    // Asignar egresos
    cuadres.forEach(cuadre => {
      const zona = cuadre.zona;
      if (!resultado[zona]) return;
      resultado[zona].totalCuadres++;
      (cuadre.pagos || []).forEach(pago => {
        const monto = Number(pago.monto) || 0;
        resultado[zona].egresos.total += monto;
        resultado[zona].egresos.count++;
      });
    });

    // Calcular balance
    let granIngresos = 0;
    let granEgresos = 0;
    Object.keys(resultado).forEach(z => {
      resultado[z].balance = resultado[z].ingresos.total - resultado[z].egresos.total;
      granIngresos += resultado[z].ingresos.total;
      granEgresos += resultado[z].egresos.total;
    });

    res.json({
      success: true,
      data: {
        fechaInicio,
        fechaFin,
        esMesCompleto,
        zonas: resultado,
        granIngresos,
        granEgresos,
        granBalance: granIngresos - granEgresos,
      },
    });
  } catch (error) {
    console.error('Error en getIngresosVsEgresos:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};


// ============================================
// GET /api/caja/egresos-detalle
// Devuelve cada egreso individual con motivo y observacion
// ============================================
exports.getEgresosDetalle = async (req, res) => {
  try {
    const { fechaInicio, fechaFin, zona } = req.query;

    if (!fechaInicio || !fechaFin) {
      return res.status(400).json({
        success: false,
        message: 'fechaInicio y fechaFin son requeridos',
      });
    }

    const filter = { fecha: { $gte: fechaInicio, $lte: fechaFin } };
    if (zona && ['TOLA', 'CHILIBULO', 'MAGDALENA'].includes(zona.toUpperCase())) {
      filter.zona = zona.toUpperCase();
    }

    const cuadres = await CuadreCaja.find(filter).lean();

    const detalle = [];
    cuadres.forEach(cuadre => {
      (cuadre.pagos || []).forEach(pago => {
        detalle.push({
          fecha: pago.fecha || cuadre.fecha,
          fechaCuadre: cuadre.fecha,
          zona: cuadre.zona,
          motivo: pago.motivoEgreso || 'SIN MOTIVO',
          observacion: pago.descripcion || '',
          monto: Number(pago.monto) || 0,
          imagen: pago.imagen || '',
          usuario: pago.usuario || null,
        });
      });
    });

    // Ordenar por fecha descendente
    detalle.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

    // Totales
    const totalMonto = detalle.reduce((sum, d) => sum + d.monto, 0);
    const totalCount = detalle.length;

    // Totales por zona
    const porZona = { TOLA: 0, CHILIBULO: 0, MAGDALENA: 0 };
    detalle.forEach(d => {
      if (porZona[d.zona] !== undefined) porZona[d.zona] += d.monto;
    });

    res.json({
      success: true,
      data: {
        fechaInicio,
        fechaFin,
        zonaFiltro: zona || 'TODAS',
        detalle,
        totalMonto,
        totalCount,
        porZona,
      },
    });
  } catch (error) {
    console.error('Error en getEgresosDetalle:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
