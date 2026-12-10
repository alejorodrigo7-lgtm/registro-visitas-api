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
