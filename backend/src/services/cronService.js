const cron = require('node-cron');
const { verificarAlertasHorario } = require('../controllers/horarioController');

// Ejecutar cada 5 minutos
cron.schedule('*/5 * * * *', async () => {
  console.log('🔄 Verificando alertas de horarios...');
  try {
    await verificarAlertasHorario();
  } catch (error) {
    console.error('❌ Error en cron job:', error);
  }
});

console.log('✅ Cron job de alertas iniciado (cada 5 minutos)');

// ============================================
// CRON DE ALERTAS SLA
// Ejecuta cada 30 minutos
// ============================================
cron.schedule('*/30 * * * *', async () => {
  console.log('SLA: Verificando servicios proximos a vencer...');
  try {
    const { verificarAlertasSLA } = require('../controllers/servicioController');
    if (typeof verificarAlertasSLA === 'function') {
      await verificarAlertasSLA();
    }
  } catch (error) {
    console.error('Error en cron SLA:', error);
  }
});

console.log('Cron job de SLA iniciado (cada 30 minutos)');

// ============================================
// CRON: TRANSFERENCIAS DENEGADAS PENDIENTES (cada 1 hora)
// ============================================
cron.schedule('*/5 * * * *', async () => {
  console.log('TRANSFERENCIAS DENEGADAS: Verificando pendientes...');
  try {
    const { verificarAlertasTransferenciasDenegadas } = require('../controllers/transferenciaController');
    if (typeof verificarAlertasTransferenciasDenegadas === 'function') {
      await verificarAlertasTransferenciasDenegadas();
    }
  } catch (error) {
    console.error('Error en cron de transferencias denegadas:', error);
  }
});

console.log('Cron job de transferencias denegadas iniciado (cada 1 hora)');
