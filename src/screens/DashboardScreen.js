import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
  TextInput,
  FlatList,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const DashboardScreen = ({ navigation }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [datePickerMode, setDatePickerMode] = useState('start');
  const [fechaInicio, setFechaInicio] = useState(new Date());
  const [fechaFin, setFechaFin] = useState(new Date());

  const [subMenuActual, setSubMenuActual] = useState('resumen');

  const [modalCorreoVisible, setModalCorreoVisible] = useState(false);
  const [usuarios, setUsuarios] = useState([]);
  const [usuariosFiltrados, setUsuariosFiltrados] = useState([]);
  const [busquedaUsuario, setBusquedaUsuario] = useState('');
  const [usuariosSeleccionados, setUsuariosSeleccionados] = useState([]);
  const [emailAdicional, setEmailAdicional] = useState('');
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);
  const [tipoReporte, setTipoReporte] = useState('visitas');

  const [stats, setStats] = useState({
    egresosPorSector: {},
    ingresosVsEgresos: {},
    egresosDetalle: [],
    totalEgresosDetalle: 0,
    totalCountEgresosDetalle: 0,
    porZonaEgresosDetalle: {},
    granIngresos: 0,
    granEgresos: 0,
    granBalance: 0,
    totalEgresos: 0,
    totalOrdenes: 0,
    ordenesAsignadas: 0,
    ordenesNoRetirado: 0,
    ordenesRetirado: 0,
    ordenesAnulado: 0,
    ordenesReconectado: 0,
    visitasRealizadas: 0,
    visitasHoy: 0,
    visitasMes: 0,
    clientesAtendidos: 0,
    promedioVisitas: 0,
    totalDepositos: 0,
    depositosPendientes: 0,
    depositosAprobados: 0,
    depositosRechazados: 0,
    totalCaja: 0,
    cajaAbierta: 0,
    cajaCerrada: 0,
    saldoTotalCaja: 0,
    totalTransferencias: 0,
    totalValorTransferencias: 0,
    transferenciasPendientes: 0,
    transferenciasAprobadas: 0,
    transferenciasDenegadas: 0,
    transferenciasPorBanco: {},
    transferenciasPorZona: {},
    transferenciasSemana: 0,
    valorTransferenciasSemana: 0,
    transferenciasMes: 0,
    valorTransferenciasMes: 0,
    transferenciasHoy: 0,
    valorTransferenciasHoy: 0,
    evolucionTransferencias: [],
    maxValorBanco: 0,
    maxValorZona: 0,
    totalServicios: 0,
    serviciosActivos: 0,
    serviciosFinalizados: 0,
    serviciosPendientes: 0,
    serviciosHoy: 0,
    serviciosSemana: 0,
    serviciosMes: 0,
    serviciosPorNombre: {},
    serviciosPorBarrio: {},
    totalDesconexiones: 0,
    desconexionesPendientes: 0,
    desconexionesEjecutadas: 0,
    reconexionesRealizadas: 0,
    totalRecibos: 0,
    recibosPendientes: 0,
    recibosSubidos: 0,
    totalUsuarios: 0,
    totalCoordinadores: 0,
    totalAdmins: 0,
    totalTecnicos: 0,
    totalClientes: 0,
    totalAsistencias: 0,
    asistenciasHoy: 0,
    ausenciasRegistradas: 0,
    totalUbicaciones: 0,
    ubicacionesHoy: 0,
    totalBodegas: 0,
    totalMateriales: 0,
    materialesAsignados: 0,
    totalReportes: 0,
    reportesPendientes: 0,
    reportesGenerados: 0,
    totalVisitas: 0,
    totalCobrado: 0,
    visitasMes: 0,
    cobradoMes: 0,
    visitasSemana: 0,
    cobradoSemana: 0,
    visitasHoy: 0,
    cobradoHoy: 0,
    visitasPorTipo: {
      COBRO: 0,
      INSTALACION: 0,
      MANTENIMIENTO: 0,
      OTROS: 0,
    },
    visitasPorUsuario: {},
    visitasPorBarrio: {},
  });

  const [recentActivity, setRecentActivity] = useState([]);

  const formatDate = (date) => {
    const d = new Date(date);
    return d.toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateAPI = (date) => {
    const d = new Date(date);
    const anio = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const dia = String(d.getDate()).padStart(2, '0');
    return anio + '-' + mes + '-' + dia;
  };

  // ✅ FUNCIÓN AUXILIAR: PARSEAR FECHA SEGURA
  const parseFechaSegura = (fecha) => {
    try {
      if (!fecha) return new Date();
      const d = new Date(fecha);
      if (isNaN(d.getTime())) return new Date();
      return d;
    } catch (error) {
      console.error('Error parseando fecha:', fecha, error);
      return new Date();
    }
  };

  // ✅ FUNCIÓN AUXILIAR: FORMATEAR FECHA SEGURA
  const formatFechaSegura = (fecha) => {
    try {
      const d = parseFechaSegura(fecha);
      return d.toISOString().split('T')[0];
    } catch (error) {
      return new Date().toISOString().split('T')[0];
    }
  };

  // ✅ Cargar TODOS los usuarios para el selector de correos
  const cargarUsuarios = async () => {
    try {
      console.log('🔍 Cargando todos los usuarios...');
      const response = await api.get('/usuarios');
      console.log('📡 Respuesta de usuarios:', response.data?.success);
      if (response.data.success) {
        const users = response.data.data || [];
        console.log(`✅ ${users.length} usuarios cargados`);
        setUsuarios(users);
        setUsuariosFiltrados(users);
      }
    } catch (error) {
      console.error('❌ Error al cargar usuarios:', error);
      const usuariosPrueba = [
        { _id: '1', nombre: 'Alejandro Abril', email: 'alejorodrigo7@gmail.com', rol: 'Admin' },
        { _id: '2', nombre: 'Liliana Chuquimarca', email: 'lilianaelizabethchuquimarca@gmail.com', rol: 'Coordinador' },
        { _id: '3', nombre: 'Byron Paucar', email: 'byron27caiza@gmail.com', rol: 'Tecnico' },
        { _id: '4', nombre: 'Diego Osorio', email: 'charly_f10th@hotmail.com', rol: 'Coordinador' },
        { _id: '5', nombre: 'Isabela Cordoba', email: 'cordobaisabelag@gmail.com', rol: 'Jefe' },
        { _id: '6', nombre: 'Mary Cordoba', email: 'isabellacordobag@hotmail.com', rol: 'Jefe' },
        { _id: '7', nombre: 'Coordinador prueba', email: 'coordinador@visitas.com', rol: 'Coordinador' },
        { _id: '8', nombre: 'Técnico prueba', email: 'tecnico@visitas.com', rol: 'Tecnico' },
      ];
      setUsuarios(usuariosPrueba);
      setUsuariosFiltrados(usuariosPrueba);
    }
  };

  const cargarDashboard = useCallback(async () => {
    try {
      setLoading(true);

      const hoy = new Date().toISOString().split('T')[0];
      const mes = new Date().getMonth();
      const fechaInicioStr = formatDateAPI(fechaInicio);
      const fechaFinStr = formatDateAPI(fechaFin);

      // Cargar egresos por sector
      let egresosPorSector = {};
      let totalEgresos = 0;
      try {
        const urlEgresos = "/cajas/egresos-por-sector?fechaInicio=" + fechaInicioStr + "&fechaFin=" + fechaFinStr;
        const egresosRes = await api.get(urlEgresos);
        if (egresosRes.data.success) {
          egresosPorSector = egresosRes.data.data.zonas || {};
          totalEgresos = egresosRes.data.data.granTotal || 0;
        }
      } catch (e) {
        console.log("Error cargando egresos:", e.message);
      }


      // Cargar ingresos vs egresos
      let ingresosVsEgresos = {};
      let granIngresos = 0;
      let granEgresos = 0;
      let granBalance = 0;
      try {
        const urlBalance = "/cajas/ingresos-vs-egresos?fechaInicio=" + fechaInicioStr + "&fechaFin=" + fechaFinStr;
        const balanceRes = await api.get(urlBalance);
        if (balanceRes.data.success) {
          ingresosVsEgresos = balanceRes.data.data.zonas || {};
          granIngresos = balanceRes.data.data.granIngresos || 0;
          granEgresos = balanceRes.data.data.granEgresos || 0;
          granBalance = balanceRes.data.data.granBalance || 0;
        }
      } catch (e) {
        console.log("Error cargando balance:", e.message);
      }


      // Cargar detalle de egresos
      let egresosDetalle = [];
      let totalEgresosDetalle = 0;
      let totalCountEgresosDetalle = 0;
      let porZonaEgresosDetalle = {};
      try {
        const urlDetalle = "/cajas/egresos-detalle?fechaInicio=" + fechaInicioStr + "&fechaFin=" + fechaFinStr;
        const detalleRes = await api.get(urlDetalle);
        if (detalleRes.data.success) {
          egresosDetalle = detalleRes.data.data.detalle || [];
          totalEgresosDetalle = detalleRes.data.data.totalMonto || 0;
          totalCountEgresosDetalle = detalleRes.data.data.totalCount || 0;
          porZonaEgresosDetalle = detalleRes.data.data.porZona || {};
        }
      } catch (e) {
        console.log("Error cargando detalle egresos:", e.message);
      }


      console.log('═══════════════════════════════════════');
      console.log(`📅 CARGANDO DASHBOARD`);
      console.log(`📅 Fecha inicio: ${fechaInicioStr}`);
      console.log(`📅 Fecha fin: ${fechaFinStr}`);
      console.log('═══════════════════════════════════════');

      // ============================================
      // 1. RECUPERACIÓN DE EQUIPOS - CON FECHAS
      // ============================================
      const [asignadas, noRetirado, retirado, anulado, reconectado] = await Promise.all([
        api.get(`/recuperacion/ordenes/estado/asignada?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
        api.get(`/recuperacion/ordenes/estado/no_retirado?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
        api.get(`/recuperacion/ordenes/estado/retirado?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
        api.get(`/recuperacion/ordenes/estado/anulado?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
        api.get(`/recuperacion/ordenes/estado/reconectado?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
      ]);

      const totalOrdenes = 
        (asignadas.data.data?.length || 0) +
        (noRetirado.data.data?.length || 0) +
        (retirado.data.data?.length || 0) +
        (anulado.data.data?.length || 0) +
        (reconectado.data.data?.length || 0);

      const response = await api.get(`/recuperacion/ordenes?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } }));
      const todasOrdenes = response.data.data || [];

      const ordenesFiltradas = todasOrdenes.filter(o => {
        const fechaCreacion = parseFechaSegura(o.fechaSubida || o.createdAt);
        const fechaCreacionStr = formatFechaSegura(fechaCreacion);
        return fechaCreacionStr >= fechaInicioStr && fechaCreacionStr <= fechaFinStr;
      });

      const visitasRealizadas = ordenesFiltradas.reduce((acc, o) => acc + (o.visitas?.length || 0), 0);
      const visitasHoy = ordenesFiltradas.filter(o => {
        const ultimaVisita = o.visitas?.[o.visitas.length - 1];
        if (!ultimaVisita) return false;
        const fechaVisita = formatFechaSegura(ultimaVisita.fechaVisita);
        return fechaVisita === hoy;
      }).length;

      const visitasMes = ordenesFiltradas.filter(o => {
        const ultimaVisita = o.visitas?.[o.visitas.length - 1];
        if (!ultimaVisita) return false;
        const fechaVisita = parseFechaSegura(ultimaVisita.fechaVisita);
        return fechaVisita.getMonth() === mes;
      }).length;

      const clientesAtendidos = ordenesFiltradas.filter(o => o.visitas?.length > 0).length;
      const totalVisitas = ordenesFiltradas.reduce((acc, o) => acc + (o.visitas?.length || 0), 0);
      const promedioVisitas = totalOrdenes > 0 ? Number((totalVisitas / totalOrdenes).toFixed(1)) : 0;

      // ============================================
      // 2. CAJA / DEPÓSITOS - CON FECHAS
      // ============================================
      let totalDepositos = 0, depositosPendientes = 0, depositosAprobados = 0, depositosRechazados = 0;
      let totalCaja = 0, cajaAbierta = 0, cajaCerrada = 0, saldoTotalCaja = 0;

      try {
        const depositosRes = await api.get(`/depositos?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (depositosRes.data.success) {
          const depositos = depositosRes.data.data || [];
          totalDepositos = depositos.length;
          depositosPendientes = depositos.filter(d => d.estado === 'pendiente').length;
          depositosAprobados = depositos.filter(d => d.estado === 'aprobado').length;
          depositosRechazados = depositos.filter(d => d.estado === 'rechazado').length;
        }
      } catch (error) {}

      try {
        const cajaRes = await api.get(`/caja/cuadres?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (cajaRes.data.success) {
          const cajaData = cajaRes.data.data || [];
          totalCaja = cajaData.length;
          cajaAbierta = cajaData.filter(c => !c.cerrado).length;
          cajaCerrada = cajaData.filter(c => c.cerrado).length;
          saldoTotalCaja = cajaData.reduce((acc, c) => acc + (c.saldoDisponible || 0), 0);
        }
      } catch (error) {}

      // ============================================
      // 3. TRANSFERENCIAS - CON FECHAS
      // ============================================
      let totalTransferencias = 0, transferenciasPendientes = 0, transferenciasAprobadas = 0, transferenciasDenegadas = 0;
      let totalValorTransferencias = 0;
      let transferenciasPorBanco = {};
      let transferenciasPorZona = {};
      let transferenciasSemana = 0, valorTransferenciasSemana = 0;
      let transferenciasMes = 0, valorTransferenciasMes = 0;
      let transferenciasHoy = 0, valorTransferenciasHoy = 0;
      let evolucionTransferencias = [];
      let maxValorBanco = 0;
      let maxValorZona = 0;

      try {
        console.log('📡 Cargando transferencias...');
        const transferenciasRes = await api.get(`/transferencias?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);

        if (transferenciasRes.data.success) {
          const transferencias = transferenciasRes.data.data || [];
          // ✅ Solo las NO denegadas cuentan para totales
          const transferenciasNoDenegadas = transferencias.filter(t => t.estado !== 'DENEGADA');
          totalTransferencias = transferenciasNoDenegadas.length;
          transferenciasPendientes = transferencias.filter(t => t.estado === 'SUBIDA').length;
          transferenciasAprobadas = transferencias.filter(t => t.estado === 'CONFIRMADA').length;
          transferenciasDenegadas = transferencias.filter(t => t.estado === 'DENEGADA').length;

          const hoyStr = new Date().toISOString().split('T')[0];
          const mesActual = new Date().getMonth();
          const semanaAtras = new Date();
          semanaAtras.setDate(semanaAtras.getDate() - 7);

          transferencias.forEach(t => {
            // ✅ EXCLUIR DENEGADAS de todos los totales
            if (t.estado === 'DENEGADA') return;

            // ✅ EXTRAER BANCO Y NÚMERO DE CUENTA COMPLETO
            let bancoNombre = 'OTRO';
            let numeroCuenta = '';
            let bancoCompleto = '';
            
            if (t.bancoCuenta) {
              // Extraer número de cuenta
              const numMatch = t.bancoCuenta.match(/N[º°]\s*(\d+)/i) || t.bancoCuenta.match(/(\d{8,})/);
              if (numMatch) {
                numeroCuenta = numMatch[1];
              }
              
              // Extraer nombre del banco
              const bancoMatch = t.bancoCuenta.match(/Banco\s+([A-Za-zÁÉÍÓÚñÑ\s]+)/i);
              if (t.bancoCuenta.toLowerCase().includes('pichincha')) {
                bancoNombre = 'PICHINCHA';
              } else if (t.bancoCuenta.toLowerCase().includes('guayaquil')) {
                bancoNombre = 'GUAYAQUIL';
              } else if (t.bancoCuenta.toLowerCase().includes('internacional')) {
                bancoNombre = 'INTERNACIONAL';
              } else if (t.bancoCuenta.toLowerCase().includes('produbanco')) {
                bancoNombre = 'PRODUBANCO';
              } else if (t.bancoCuenta.toLowerCase().includes('bolivariano')) {
                bancoNombre = 'BOLIVARIANO';
              } else {
                bancoNombre = t.bancoCuenta.substring(0, 30).toUpperCase();
              }
              
              // Construir clave única
              bancoCompleto = numeroCuenta ? `${bancoNombre} (${numeroCuenta})` : bancoNombre;
            }

            const zona = t.zonaSector || 'SIN ZONA';
            const valor = t.valor || 0;
            const fecha = parseFechaSegura(t.fechaTransferencia || t.createdAt);
            const fechaStr = formatFechaSegura(fecha);

            totalValorTransferencias += valor;

            // ✅ GUARDAR BANCO CON NÚMERO DE CUENTA
            if (!transferenciasPorBanco[bancoCompleto]) {
              transferenciasPorBanco[bancoCompleto] = { 
                total: 0, 
                totalValor: 0,
                bancoNombre: bancoNombre,
                numeroCuenta: numeroCuenta
              };
            }
            transferenciasPorBanco[bancoCompleto].total += 1;
            transferenciasPorBanco[bancoCompleto].totalValor += valor;

            // ... resto del código igual

            if (!transferenciasPorZona[zona]) {
              transferenciasPorZona[zona] = { total: 0, totalValor: 0 };
            }
            transferenciasPorZona[zona].total += 1;
            transferenciasPorZona[zona].totalValor += valor;

            if (fechaStr === hoyStr) {
              transferenciasHoy++;
              valorTransferenciasHoy += valor;
            }
            if (fecha >= semanaAtras) {
              transferenciasSemana++;
              valorTransferenciasSemana += valor;
            }
            if (fecha.getMonth() === mesActual) {
              transferenciasMes++;
              valorTransferenciasMes += valor;
            }
          });

          const valoresBanco = Object.values(transferenciasPorBanco).map(d => d.totalValor);
          maxValorBanco = valoresBanco.length > 0 ? Math.max(...valoresBanco) : 0;

          const valoresZona = Object.values(transferenciasPorZona).map(d => d.totalValor);
          maxValorZona = valoresZona.length > 0 ? Math.max(...valoresZona) : 0;

          const evolucionMap = {};
          transferencias.forEach(t => {
            const fecha = parseFechaSegura(t.fechaTransferencia || t.createdAt);
            const fechaStr = formatFechaSegura(fecha);
            const valor = t.valor || 0;

            if (!evolucionMap[fechaStr]) {
              evolucionMap[fechaStr] = { transferencias: 0, valor: 0 };
            }
            evolucionMap[fechaStr].transferencias += 1;
            evolucionMap[fechaStr].valor += valor;
          });

          evolucionTransferencias = Object.entries(evolucionMap)
            .map(([fecha, datos]) => ({ fecha: new Date(fecha), ...datos }))
            .sort((a, b) => a.fecha - b.fecha);

          console.log(`✅ Transferencias: ${totalTransferencias}, Bancos: ${Object.keys(transferenciasPorBanco).length}`);
        }
      } catch (error) {
        console.error('❌ Error al cargar transferencias:', error);
      }

      // ============================================
      // 4. SERVICIOS - CON FECHAS
      // ============================================
      let totalServicios = 0, serviciosActivos = 0, serviciosFinalizados = 0, serviciosPendientes = 0;
      let serviciosHoy = 0, serviciosSemana = 0, serviciosMes = 0;
      let serviciosPorNombre = {};
      let serviciosPorBarrio = {};

      try {
        console.log('🔍 Cargando servicios con fechas...');
        console.log(`📅 Fechas: ${fechaInicioStr} a ${fechaFinStr}`);

        const [tomadosRes, ejecutadosRes, pendientesRes, retroalimentadosRes] = await Promise.all([
          api.get(`/servicios/estado/TOMADO?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
          api.get(`/servicios/estado/EJECUTADO?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
          api.get(`/servicios/estado/PENDIENTE?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
          api.get(`/servicios/estado/RETROALIMENTADO?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`).catch(() => ({ data: { data: [] } })),
        ]);

        const tomados = tomadosRes.data?.data || [];
        const ejecutados = ejecutadosRes.data?.data || [];
        const pendientes = pendientesRes.data?.data || [];
        const retroalimentados = retroalimentadosRes.data?.data || [];

        console.log(`✅ Servicios: TOMADO=${tomados.length}, EJECUTADO=${ejecutados.length}, PENDIENTE=${pendientes.length}, RETROALIMENTADO=${retroalimentados.length}`);

        totalServicios = tomados.length + ejecutados.length + pendientes.length + retroalimentados.length;
        serviciosActivos = tomados.length;
        serviciosFinalizados = ejecutados.length;
        serviciosPendientes = pendientes.length;

        const todosLosServicios = [...tomados, ...ejecutados, ...pendientes, ...retroalimentados];

        const hoyStr = new Date().toISOString().split('T')[0];
        const semanaAtras = new Date();
        semanaAtras.setDate(semanaAtras.getDate() - 7);
        const mesActual = new Date().getMonth();

        todosLosServicios.forEach(s => {
          const fecha = parseFechaSegura(s.createdAt || s.fechaCreacion);
          const fechaStr = formatFechaSegura(fecha);
          const nombreServicio = s.nombreServicio || 'Sin especificar';
          const barrio = s.barrio || 'Sin barrio';

          // === POR TIPO ===
          if (!serviciosPorNombre[nombreServicio]) {
            serviciosPorNombre[nombreServicio] = { total: 0, hoy: 0, semana: 0, mes: 0 };
          }
          serviciosPorNombre[nombreServicio].total++;
          if (fechaStr === hoyStr) {
            serviciosHoy++;
            serviciosPorNombre[nombreServicio].hoy++;
          }
          if (fecha >= semanaAtras) {
            serviciosSemana++;
            serviciosPorNombre[nombreServicio].semana++;
          }
          if (fecha.getMonth() === mesActual && fecha.getFullYear() === new Date().getFullYear()) {
            serviciosMes++;
            serviciosPorNombre[nombreServicio].mes++;
          }

          // === POR BARRIO ===
          if (!serviciosPorBarrio[barrio]) {
            serviciosPorBarrio[barrio] = { total: 0, tipos: {} };
          }
          serviciosPorBarrio[barrio].total++;
          if (!serviciosPorBarrio[barrio].tipos[nombreServicio]) {
            serviciosPorBarrio[barrio].tipos[nombreServicio] = 0;
          }
          serviciosPorBarrio[barrio].tipos[nombreServicio]++;
        });

      } catch (error) {
        console.error('❌ Error al cargar servicios:', error);
      }

      // ============================================
      // 5. DESCONEXIONES - CON FECHAS
      // ============================================
      let totalDesconexiones = 0, desconexionesPendientes = 0, desconexionesEjecutadas = 0, reconexionesRealizadas = 0;

      try {
        const desconexionesRes = await api.get(`/desconexiones?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (desconexionesRes.data.success) {
          const desconexiones = desconexionesRes.data.data || [];
          totalDesconexiones = desconexiones.length;
          desconexionesPendientes = desconexiones.filter(d => d.estado === 'pendiente').length;
          desconexionesEjecutadas = desconexiones.filter(d => d.estado === 'ejecutada').length;
          reconexionesRealizadas = desconexiones.filter(d => d.estado === 'reconectado').length;
        }
      } catch (error) {}

      // ============================================
      // 6. RECIBOS - CON FECHAS
      // ============================================
      let totalRecibos = 0, recibosPendientes = 0, recibosSubidos = 0;

      try {
        const recibosRes = await api.get(`/recibos?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (recibosRes.data.success) {
          const recibos = recibosRes.data.data || [];
          totalRecibos = recibos.length;
          recibosPendientes = recibos.filter(r => r.estado === 'pendiente').length;
          recibosSubidos = recibos.filter(r => r.estado === 'subido').length;
        }
      } catch (error) {}

      // ============================================
      // 7. USUARIOS - SIN FILTRO DE FECHAS
      // ============================================
      let totalUsuarios = 0, totalCoordinadores = 0, totalAdmins = 0, totalTecnicos = 0, totalClientes = 0;

      try {
        const usersRes = await api.get('/usuarios');
        if (usersRes.data.success) {
          const users = usersRes.data.data || [];
          totalUsuarios = users.length;
          totalCoordinadores = users.filter(u => u.rol?.toLowerCase() === 'coordinador').length;
          totalAdmins = users.filter(u => ['admin', 'jefe'].includes(u.rol?.toLowerCase())).length;
          totalTecnicos = users.filter(u => u.rol?.toLowerCase() === 'tecnico').length;
          totalClientes = users.filter(u => u.rol?.toLowerCase() === 'cliente').length;
        }
      } catch (error) {
        console.error('❌ Error al cargar usuarios en dashboard:', error);
      }

      // ============================================
      // 8. ASISTENCIA - CON FECHAS
      // ============================================
      let totalAsistencias = 0, asistenciasHoy = 0, ausenciasRegistradas = 0;

      try {
        const asistenciaRes = await api.get(`/asistencia?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (asistenciaRes.data.success) {
          const asistencias = asistenciaRes.data.data || [];
          totalAsistencias = asistencias.length;
          asistenciasHoy = asistencias.filter(a => {
            const fecha = formatFechaSegura(a.fecha);
            return fecha === hoy;
          }).length;
          ausenciasRegistradas = asistencias.filter(a => a.estado === 'ausente').length;
        }
      } catch (error) {}

      // ============================================
      // 9. UBICACIONES - CON FECHAS
      // ============================================
      let totalUbicaciones = 0, ubicacionesHoy = 0;

      try {
        const ubicacionesRes = await api.get(`/ubicaciones?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (ubicacionesRes.data.success) {
          const ubicaciones = ubicacionesRes.data.data || [];
          totalUbicaciones = ubicaciones.length;
          ubicacionesHoy = ubicaciones.filter(u => {
            const fecha = formatFechaSegura(u.createdAt || u.fecha);
            return fecha === hoy;
          }).length;
        }
      } catch (error) {}

      // ============================================
      // 10. BODEGAS - SIN FILTRO
      // ============================================
      let totalBodegas = 0, totalMateriales = 0, materialesAsignados = 0;

      try {
        const bodegasRes = await api.get('/bodegas');
        if (bodegasRes.data.success) {
          const bodegas = bodegasRes.data.data || [];
          totalBodegas = bodegas.length;
          totalMateriales = bodegas.reduce((acc, b) => acc + (b.materiales?.length || 0), 0);
          materialesAsignados = bodegas.reduce((acc, b) => acc + (b.materiales?.filter(m => m.asignado).length || 0), 0);
        }
      } catch (error) {}

      // ============================================
      // 11. REPORTES - CON FECHAS
      // ============================================
      let totalReportes = 0, reportesPendientes = 0, reportesGenerados = 0;

      try {
        const reportesRes = await api.get(`/reportes?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        if (reportesRes.data.success) {
          const reportes = reportesRes.data.data || [];
          totalReportes = reportes.length;
          reportesPendientes = reportes.filter(r => r.estado === 'pendiente').length;
          reportesGenerados = reportes.filter(r => r.estado === 'generado').length;
        }
      } catch (error) {}

      // ============================================
      // 12. VISITAS - CON FECHAS
      // ============================================
      let totalVisitasData = 0, totalCobradoData = 0;
      let visitasMesCount = 0, cobradoMesCount = 0;
      let visitasSemanaCount = 0, cobradoSemanaCount = 0;
      let visitasHoyCount = 0, cobradoHoyCount = 0;
      let visitasPorTipo = { COBRO: 0, INSTALACION: 0, MANTENIMIENTO: 0, OTROS: 0 };
      let visitasPorUsuario = {};
      let visitasPorBarrio = {};

      try {
        console.log('📡 Cargando visitas con fechas...');
        const visitasRes = await api.get(`/visitas?fechaInicio=${fechaInicioStr}&fechaFin=${fechaFinStr}`);
        console.log('📡 Visitas recibidas:', visitasRes.data?.data?.length || 0);

        if (visitasRes.data.success) {
          const visitas = visitasRes.data.data || [];
          totalVisitasData = visitas.length;

          const hoyStr = new Date().toISOString().split('T')[0];
          const mesActual = new Date().getMonth();
          const semanaAtras = new Date();
          semanaAtras.setDate(semanaAtras.getDate() - 7);

          let coordinadores = [];
          try {
            const usersRes = await api.get('/usuarios');
            if (usersRes.data.success) {
              coordinadores = usersRes.data.data
                .filter(u => u.rol?.toLowerCase() === 'coordinador')
                .map(u => u.nombre);
              console.log('📡 Coordinadores encontrados:', coordinadores);
            }
          } catch (error) {
            console.error('❌ Error cargando coordinadores:', error);
          }

          visitas.forEach((v, index) => {
            const fecha = parseFechaSegura(v.fecha);
            const fechaStr = formatFechaSegura(fecha);
            const esCobro = v.tipo === 'Cobro';
            const monto = v.monto || 0;

            const usuario = v.usuario?.nombre || v.tecnico?.nombre || v.creadoPor?.nombre || 'Sin asignar';

            const esCoordinador = coordinadores.some(c =>
              usuario.toLowerCase().includes(c.toLowerCase()) ||
              c.toLowerCase().includes(usuario.toLowerCase())
            );

            if (!esCoordinador && coordinadores.length > 0) {
              return;
            }

            if (!visitasPorUsuario[usuario]) {
              visitasPorUsuario[usuario] = { hoy: 0, semana: 0, mes: 0, total: 0, cobradoTotal: 0, cobradoSemana: 0, cobradoMes: 0 };
            }

            let tipo = v.tipo || 'OTROS';
            let tipoMapeado = 'OTROS';
            if (tipo === 'Cobro') tipoMapeado = 'COBRO';
            else if (tipo === 'Instalación') tipoMapeado = 'INSTALACION';
            else if (tipo === 'Mantenimiento') tipoMapeado = 'MANTENIMIENTO';

            visitasPorTipo[tipoMapeado] = (visitasPorTipo[tipoMapeado] || 0) + 1;

            if (esCobro) {
              totalCobradoData += monto;
              visitasPorUsuario[usuario].cobradoTotal = (visitasPorUsuario[usuario].cobradoTotal || 0) + monto;
            }

            if (fecha.getMonth() === mesActual) {
              visitasMesCount++;
              visitasPorUsuario[usuario].mes++;
              if (esCobro) {
                cobradoMesCount += monto;
                visitasPorUsuario[usuario].cobradoMes = (visitasPorUsuario[usuario].cobradoMes || 0) + monto;
              }
            }

            if (fecha >= semanaAtras) {
              visitasSemanaCount++;
              visitasPorUsuario[usuario].semana++;
              if (esCobro) {
                cobradoSemanaCount += monto;
                visitasPorUsuario[usuario].cobradoSemana = (visitasPorUsuario[usuario].cobradoSemana || 0) + monto;
              }
            }

            if (fechaStr === hoyStr) {
              visitasHoyCount++;
              visitasPorUsuario[usuario].hoy++;
              if (esCobro) cobradoHoyCount += monto;
            }

            visitasPorUsuario[usuario].total++;

            // NUEVO: Agrupar por barrio
            const barrio = v.barrio || 'Sin barrio';
            if (!visitasPorBarrio[barrio]) {
              visitasPorBarrio[barrio] = { total: 0, cobrado: 0 };
            }
            visitasPorBarrio[barrio].total++;
            if (esCobro) {
              visitasPorBarrio[barrio].cobrado = (visitasPorBarrio[barrio].cobrado || 0) + monto;
            }
          });

          const usuariosOrdenados = Object.entries(visitasPorUsuario)
            .sort((a, b) => b[1].total - a[1].total);
          visitasPorUsuario = Object.fromEntries(usuariosOrdenados);

          console.log('📊 visitasPorUsuario FINAL:', Object.keys(visitasPorUsuario).length, 'usuarios');
        }
      } catch (error) {
        console.error('Error al cargar visitas:', error);
      }

      // ============================================
      // 13. ACTIVIDAD RECIENTE
      // ============================================
      const sorted = [...ordenesFiltradas].sort((a, b) =>
        parseFechaSegura(b.fechaSubida || b.createdAt) - parseFechaSegura(a.fechaSubida || a.createdAt)
      );
      setRecentActivity(sorted.slice(0, 5));

      // ============================================
      // 14. ACTUALIZAR ESTADÍSTICAS
      // ============================================
      setStats({
        egresosPorSector,
        totalEgresos,
        ingresosVsEgresos,
        granIngresos,
        granEgresos,
        granBalance,
                egresosDetalle,
        totalEgresosDetalle,
        totalCountEgresosDetalle,
        porZonaEgresosDetalle,
        totalOrdenes,
        ordenesAsignadas: asignadas.data.data?.length || 0,
        ordenesNoRetirado: noRetirado.data.data?.length || 0,
        ordenesRetirado: retirado.data.data?.length || 0,
        ordenesAnulado: anulado.data.data?.length || 0,
        ordenesReconectado: reconectado.data.data?.length || 0,
        visitasRealizadas,
        visitasHoy,
        visitasMes,
        clientesAtendidos,
        promedioVisitas,
        totalDepositos,
        depositosPendientes,
        depositosAprobados,
        depositosRechazados,
        totalCaja,
        cajaAbierta,
        cajaCerrada,
        saldoTotalCaja,
        totalTransferencias,
        totalValorTransferencias,
        transferenciasPendientes,
        transferenciasAprobadas,
        transferenciasDenegadas,
        transferenciasPorBanco,
        transferenciasPorZona,
        transferenciasSemana,
        valorTransferenciasSemana,
        transferenciasMes,
        valorTransferenciasMes,
        transferenciasHoy,
        valorTransferenciasHoy,
        evolucionTransferencias,
        maxValorBanco,
        maxValorZona,
        totalServicios,
        serviciosActivos,
        serviciosFinalizados,
        serviciosPendientes,
        serviciosHoy,
        serviciosSemana,
        serviciosMes,
        serviciosPorNombre,
        serviciosPorBarrio,
        totalDesconexiones,
        desconexionesPendientes,
        desconexionesEjecutadas,
        reconexionesRealizadas,
        totalRecibos,
        recibosPendientes,
        recibosSubidos,
        totalUsuarios,
        totalCoordinadores,
        totalAdmins,
        totalTecnicos,
        totalClientes,
        totalAsistencias,
        asistenciasHoy,
        ausenciasRegistradas,
        totalUbicaciones,
        ubicacionesHoy,
        totalBodegas,
        totalMateriales,
        materialesAsignados,
        totalReportes,
        reportesPendientes,
        reportesGenerados,
        totalVisitas: totalVisitasData,
        totalCobrado: totalCobradoData,
        visitasMes: visitasMesCount,
        cobradoMes: cobradoMesCount,
        visitasSemana: visitasSemanaCount,
        cobradoSemana: cobradoSemanaCount,
        visitasHoy: visitasHoyCount,
        cobradoHoy: cobradoHoyCount,
        visitasPorTipo,
        visitasPorUsuario,
        visitasPorBarrio,
      });

      console.log('✅ Dashboard cargado correctamente');

    } catch (error) {
      console.error('❌ Error cargando dashboard:', error);
      Alert.alert('Error', 'No se pudieron cargar los datos del dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [fechaInicio, fechaFin]);

  useEffect(() => {
    cargarDashboard();
    cargarUsuarios();
  }, []);

  useEffect(() => {
    cargarDashboard();
  }, [fechaInicio, fechaFin]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    cargarDashboard();
  }, [cargarDashboard]);

  const handleDateChange = (event, selectedDate) => {
    setShowDatePicker(false);
    if (selectedDate) {
      if (datePickerMode === 'start') {
        setFechaInicio(selectedDate);
      } else {
        setFechaFin(selectedDate);
      }
    }
  };

  const aplicarFiltroRapido = (dias) => {
    const hoy = new Date();
    const inicio = new Date();
    inicio.setDate(inicio.getDate() - dias);
    setFechaInicio(inicio);
    setFechaFin(hoy);
    setTimeout(() => cargarDashboard(), 100);
  };

  const buscarUsuarios = (texto) => {
    setBusquedaUsuario(texto);
    if (texto.trim() === '') {
      setUsuariosFiltrados(usuarios);
    } else {
      const filtrados = usuarios.filter(u =>
        u.nombre?.toLowerCase().includes(texto.toLowerCase()) ||
        u.email?.toLowerCase().includes(texto.toLowerCase())
      );
      setUsuariosFiltrados(filtrados);
    }
  };

  const toggleUsuarioSeleccionado = (usuario) => {
    const exists = usuariosSeleccionados.find(u => u._id === usuario._id);
    if (exists) {
      setUsuariosSeleccionados(usuariosSeleccionados.filter(u => u._id !== usuario._id));
    } else {
      setUsuariosSeleccionados([...usuariosSeleccionados, usuario]);
    }
  };

  const abrirModalCorreo = (tipo) => {
    setTipoReporte(tipo);
    setUsuariosSeleccionados([]);
    setEmailAdicional('');
    setBusquedaUsuario('');
    setUsuariosFiltrados(usuarios);
    setModalCorreoVisible(true);
  };

  const enviarEstadisticasPorCorreo = async () => {
    const emails = [
      ...usuariosSeleccionados.map(u => u.email),
      emailAdicional
    ].filter(e => e && e.trim() !== '');

    if (emails.length === 0) {
      Alert.alert('Error', 'Selecciona al menos un usuario o ingresa un correo adicional');
      return;
    }

    setEnviandoCorreo(true);

    try {
      const reporte = generarReporte(tipoReporte);

      const response = await api.post('/email/enviar-reporte', {
        to: emails,
        subject: `📊 Reporte de ${getTituloReporte(tipoReporte)} - ${new Date().toLocaleDateString('es-EC')}`,
        body: reporte,
      });

      if (response.data.success) {
        Alert.alert('✅ Éxito', `Reporte enviado a ${emails.length} destinatario(s)`);
        setModalCorreoVisible(false);
        setUsuariosSeleccionados([]);
        setEmailAdicional('');
      } else {
        Alert.alert('Error', response.data.message || 'No se pudo enviar el reporte');
      }
    } catch (error) {
      console.error('❌ Error al enviar reporte:', error);
      Alert.alert('Error', error.response?.data?.message || 'Error al enviar el reporte');
    } finally {
      setEnviandoCorreo(false);
    }
  };

  // ============================================
  // ✅ ABRIR APP DE CORREO CON EL REPORTE (sin backend de email)
  // Reemplaza a enviarEstadisticasPorCorreo() para no depender de SendGrid.
  // Para reactivar el envío por backend: descomentar enviarEstadisticasPorCorreo arriba
  // y volver a llamarla desde el botón del modal.
  // ============================================
  const abrirCorreoConReporte = async () => {
    const emails = [
      ...usuariosSeleccionados.map(u => u.email),
      emailAdicional
    ].filter(e => e && e.trim() !== '');

    if (emails.length === 0) {
      Alert.alert('Error', 'Selecciona al menos un usuario o ingresa un correo adicional');
      return;
    }

    try {
      // 1. Generar el reporte en texto plano (ya lo hace generarReporte)
      const reporte = generarReporte(tipoReporte);

      // 2. Construir mailto: con destinatarios, asunto y cuerpo
      const asunto = encodeURIComponent(
        '📊 Reporte de ' + getTituloReporte(tipoReporte) + ' - ' + new Date().toLocaleDateString('es-EC')
      );
      const cuerpo = encodeURIComponent(reporte);
      const destinatarios = emails.join(',');
      const url = 'mailto:' + destinatarios + '?subject=' + asunto + '&body=' + cuerpo;

      // 3. Abrir la app de correo nativa
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert('Error', 'No hay app de correo configurada en este dispositivo');
        return;
      }
      await Linking.openURL(url);
      console.log('✅ App de correo abierta con el reporte');

      // 4. Cerrar el modal y limpiar selección
      setModalCorreoVisible(false);
      setUsuariosSeleccionados([]);
      setEmailAdicional('');
    } catch (error) {
      console.error('❌ Error abriendo app de correo:', error);
      Alert.alert('Error', error.message || 'No se pudo abrir la app de correo');
    }
  };

  // ✅ GENERAR REPORTE CON FECHAS EN EL TÍTULO
  const descargarCSV = async () => {
    try {
      const detalle = stats.egresosDetalle || [];
      if (detalle.length === 0) {
        Alert.alert('Sin datos', 'No hay egresos para descargar');
        return;
      }

      // Encabezado CSV
      let csv = 'Fecha,Zona,Motivo,Observacion,Monto\n';

      // Filas
      detalle.forEach((e) => {
        const fecha = (e.fechaCuadre || e.fecha || '').toString().substring(0, 10);
        const zona = e.zona || '';
        const motivo = (e.motivo || '').replace(/,/g, ';');
        const obs = (e.observacion || '').replace(/,/g, ';').replace(/\n/g, ' ');
        const monto = (e.monto || 0).toFixed(2);
        csv += fecha + ',' + zona + ',' + motivo + ',' + obs + ',' + monto + '\n';
      });

      // Totales por zona
      csv += '\n';
      ['TOLA', 'CHILIBULO', 'MAGDALENA'].forEach((zona) => {
        const total = detalle.filter(e => e.zona === zona).reduce((s, e) => s + (e.monto || 0), 0);
        csv += ',TOTAL ' + zona + ',,,' + total.toFixed(2) + '\n';
      });
      csv += ',TOTAL GENERAL,,,' + (stats.totalEgresosDetalle || 0).toFixed(2) + '\n';

      // Guardar archivo
      const fileName = 'Egresos_' + (stats.fechaInicio || '') + '_' + (stats.fechaFin || '') + '.csv';
      const fileUri = FileSystem.documentDirectory + fileName;

      await FileSystem.writeAsStringAsync(fileUri, csv, { encoding: FileSystem.EncodingType.UTF8 });

      // Compartir
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'text/csv',
          dialogTitle: 'Descargar Excel',
          UTI: 'public.comma-separated-values-text',
        });
      } else {
        Alert.alert('Archivo guardado', 'El archivo se guardo en: ' + fileUri);
      }
    } catch (error) {
      console.error('Error CSV:', error);
      Alert.alert('Error', 'No se pudo generar el archivo: ' + error.message);
    }
  };

  const generarReporte = (tipo) => {
    const fecha = new Date().toLocaleDateString('es-EC');
    const fechaInicioStr = formatDate(fechaInicio);
    const fechaFinStr = formatDate(fechaFin);
    
    // ✅ TÍTULO CON FECHAS SELECCIONADAS
    let reporte = `📊 REPORTE DE ${getTituloReporte(tipo).toUpperCase()} - RA²P\n`;
    reporte += `📅 DEL ${fechaInicioStr.toUpperCase()} AL ${fechaFinStr.toUpperCase()}\n`;
    reporte += `════════════════════════════════════\n`;
    reporte += `Fecha de generación: ${fecha}\n`;
    reporte += `════════════════════════════════════\n\n`;

    switch (tipo) {
      case 'visitas':
        // TOTAL GENERAL DEL RANGO
        reporte += `📌 TOTAL GENERAL DEL RANGO\n`;
        reporte += `- Total Visitas: ${stats.totalVisitas}\n`;
        reporte += `- Total Cobrado: $${stats.totalCobrado.toFixed(2)}\n\n`;

        // POR BARRIO
        reporte += `📍 POR BARRIO\n`;
        reporte += `====================================\n`;
        const barriosReporte = stats.visitasPorBarrio || {};
        if (Object.keys(barriosReporte).length === 0) {
          reporte += `- No hay visitas en el rango seleccionado\n`;
        } else {
          const barriosOrdenados = Object.entries(barriosReporte).sort((a, b) => b[1].total - a[1].total);
          for (const [barrio, datos] of barriosOrdenados) {
            reporte += `- ${barrio}: ${datos.total} visitas | $${(datos.cobrado || 0).toFixed(2)}\n`;
          }
        }
        reporte += `\n`;

        // VISITAS POR COORDINADOR
        reporte += `👤 VISITAS POR COORDINADOR\n`;
        reporte += `====================================\n`;
        const usuariosReporte = stats.visitasPorUsuario || {};
        if (Object.keys(usuariosReporte).length === 0) {
          reporte += `- No hay visitas de coordinadores registradas\n`;
        } else {
          for (const [nombre, datos] of Object.entries(usuariosReporte)) {
            reporte += `- ${nombre}: Total ${datos.total} | Cobrado ${(datos.cobradoTotal || 0).toFixed(2)}\n`;
          }
        }
        break;

      case 'cajas':
        reporte += `💰 CAJA / DEPÓSITOS\n`;
        reporte += `- Total Depósitos: ${stats.totalDepositos}\n`;
        reporte += `- Depósitos Pendientes: ${stats.depositosPendientes}\n`;
        reporte += `- Depósitos Aprobados: ${stats.depositosAprobados}\n`;
        reporte += `- Depósitos Rechazados: ${stats.depositosRechazados}\n\n`;
        reporte += `📋 CUADRES DE CAJA\n`;
        reporte += `- Total Cuadres: ${stats.totalCaja}\n`;
        reporte += `- Caja Abierta: ${stats.cajaAbierta}\n`;
        reporte += `- Caja Cerrada: ${stats.cajaCerrada}\n`;
        reporte += `- Saldo Total: $${stats.saldoTotalCaja.toFixed(2)}\n`;
        break;
      case 'egresos':
        reporte += '💸 EGRESOS POR SECTOR' + String.fromCharCode(10);
        reporte += '====================================' + String.fromCharCode(10);
        reporte += '💰 GRAN TOTAL: $' + (stats.totalEgresos || 0).toFixed(2) + String.fromCharCode(10, 10);

        ['TOLA', 'CHILIBULO', 'MAGDALENA'].forEach((zona) => {
          const data = stats.egresosPorSector?.[zona] || { porMotivo: {}, totalEgresos: 0, totalCount: 0 };
          reporte += '📍 ' + zona + String.fromCharCode(10);
          reporte += '- Total: $' + (data.totalEgresos || 0).toFixed(2) + ' (' + (data.totalCount || 0) + ' egresos)' + String.fromCharCode(10);
          const motivos = Object.entries(data.porMotivo || {});
          if (motivos.length === 0) {
            reporte += '  (Sin egresos en el rango)' + String.fromCharCode(10);
          } else {
            motivos.forEach(([motivo, m]) => {
              reporte += '  • ' + motivo + ': ' + m.count + ' egresos - $' + m.total.toFixed(2) + String.fromCharCode(10);
            });
          }
          reporte += String.fromCharCode(10);
        });
        break;

      case 'detalle-egresos':
        reporte += '📋 DETALLE DE EGRESOS' + String.fromCharCode(10);
        reporte += '====================================' + String.fromCharCode(10);
        reporte += '💰 Total General: $' + (stats.totalEgresosDetalle || 0).toFixed(2) + ' (' + (stats.totalCountEgresosDetalle || 0) + ' egresos)' + String.fromCharCode(10, 10);

        ['TOLA', 'CHILIBULO', 'MAGDALENA'].forEach((zona) => {
          const egresosZona = (stats.egresosDetalle || []).filter(e => e.zona === zona);
          const totalZona = egresosZona.reduce((sum, e) => sum + (e.monto || 0), 0);

          reporte += '📍 ' + zona + ' - Total: $' + totalZona.toFixed(2) + ' (' + egresosZona.length + ' egresos)' + String.fromCharCode(10);
          reporte += '------------------------------------' + String.fromCharCode(10);

          if (egresosZona.length === 0) {
            reporte += '  (Sin egresos)' + String.fromCharCode(10, 10);
          } else {
            egresosZona.forEach((e) => {
              reporte += '📅 ' + (e.fechaCuadre || e.fecha) + ' | ' + e.motivo + String.fromCharCode(10);
              reporte += '   Obs: ' + (e.observacion || '(sin observacion)') + String.fromCharCode(10);
              reporte += '   Monto: $' + e.monto.toFixed(2) + String.fromCharCode(10, 10);
            });
          }
        });

        reporte += '====================================' + String.fromCharCode(10);
        reporte += '💰 TOTAL GENERAL: $' + (stats.totalEgresosDetalle || 0).toFixed(2) + String.fromCharCode(10);
        break;

      case 'balance':
        reporte += '📊 INGRESOS VS EGRESOS' + String.fromCharCode(10);
        reporte += '====================================' + String.fromCharCode(10);
        reporte += '💰 GRAN TOTAL:' + String.fromCharCode(10);
        reporte += '- Ingresos: $' + (stats.granIngresos || 0).toFixed(2) + String.fromCharCode(10);
        reporte += '- Egresos: $' + (stats.granEgresos || 0).toFixed(2) + String.fromCharCode(10);
        reporte += '- Balance: $' + (stats.granBalance || 0).toFixed(2) + String.fromCharCode(10, 10);

        ['TOLA', 'CHILIBULO', 'MAGDALENA'].forEach((zona) => {
          const data = stats.ingresosVsEgresos?.[zona] || { ingresos: { total: 0, count: 0 }, egresos: { total: 0, count: 0 }, balance: 0, totalCuadres: 0 };
          reporte += '📍 ' + zona + String.fromCharCode(10);
          reporte += '  • Ingresos: $' + (data.ingresos?.total || 0).toFixed(2) + ' (' + (data.ingresos?.count || 0) + ' movs)' + String.fromCharCode(10);
          reporte += '  • Egresos: $' + (data.egresos?.total || 0).toFixed(2) + ' (' + (data.egresos?.count || 0) + ' movs)' + String.fromCharCode(10);
          reporte += '  • Balance: $' + (data.balance || 0).toFixed(2) + String.fromCharCode(10, 10);
        });
        break;

      case 'transferencias':
        reporte += `🔄 TRANSFERENCIAS\n`;
        reporte += `====================================\n`;
        reporte += `📌 TOTALES\n`;
        reporte += `- Total Transferencias: ${stats.totalTransferencias}\n`;
        reporte += `- Total Valor: ${(stats.totalValorTransferencias || 0).toFixed(2)}\n\n`;

                reporte += `🏦 POR BANCO + CUENTA\n`;
        reporte += `====================================\n`;
        const bancos = stats.transferenciasPorBanco || {};
        if (Object.keys(bancos).length === 0) {
          reporte += `- No hay transferencias registradas\n`;
        } else {
          const bancosOrdenados = Object.entries(bancos).sort((a, b) => b[1].totalValor - a[1].totalValor);
          for (const [clave, datos] of bancosOrdenados) {
            // ✅ Mostrar banco completo con número de cuenta
            const bancoNombre = datos.bancoNombre || clave;
            const cuentaInfo = datos.numeroCuenta ? ` | 💳 Cuenta: ${datos.numeroCuenta}` : '';
            reporte += `- 🏦 ${bancoNombre}${cuentaInfo}\n`;
            reporte += `  📄 ${datos.total} transferencias | 💰 Total: $${datos.totalValor.toFixed(2)}\n`;
            reporte += `  📊 Promedio: $${(datos.totalValor / datos.total).toFixed(2)}\n`;
          }
        }

        reporte += `\n📍 POR ZONA/SECTOR\n`;
        reporte += `====================================\n`;
        const zonas = stats.transferenciasPorZona || {};
        if (Object.keys(zonas).length === 0) {
          reporte += `- No hay transferencias registradas\n`;
        } else {
          const zonasOrdenadas = Object.entries(zonas).sort((a, b) => b[1].totalValor - a[1].totalValor);
          for (const [zona, datos] of zonasOrdenadas) {
            reporte += `- ${zona}: ${datos.total} transf - $${datos.totalValor.toFixed(2)}\n`;
          }
        }
        break;

      case 'servicios':
        reporte += `🛠 SERVICIOS\n`;
        reporte += `====================================\n`;
        reporte += `📌 POR PERÍODO\n`;
        reporte += `- Servicios de Hoy: ${stats.serviciosHoy}\n`;
        reporte += `- Servicios de la Semana: ${stats.serviciosSemana}\n`;
        reporte += `- Servicios del Mes: ${stats.serviciosMes}\n\n`;

        reporte += `📋 POR ESTADO\n`;
        reporte += `- 🟡 Activos (TOMADO): ${stats.serviciosActivos}\n`;
        reporte += `- 🟢 Finalizados (EJECUTADO): ${stats.serviciosFinalizados}\n`;
        reporte += `- 🔴 Pendientes: ${stats.serviciosPendientes}\n`;
        const retroalimentados = stats.totalServicios - stats.serviciosActivos - stats.serviciosFinalizados - stats.serviciosPendientes;
        reporte += `- 🔵 Retroalimentados: ${retroalimentados}\n\n`;

        reporte += `📋 POR TIPO DE SERVICIO\n`;
        const tipos = stats.serviciosPorNombre || {};
        if (Object.keys(tipos).length === 0) {
          reporte += `- No hay servicios registrados\n`;
        } else {
          const tiposOrdenados = Object.entries(tipos).sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
          for (const [nombre, datos] of tiposOrdenados) {
            const total = datos.total || 0;
            const pct = stats.totalServicios > 0 ? ((total / stats.totalServicios) * 100).toFixed(1) : 0;
            reporte += '- ' + nombre + ': ' + total + ' servicios (' + pct + '%)' + '\n';
          }
        }

        reporte += '\n';
        reporte += '📍 POR BARRIO' + '\n';
        reporte += '====================================' + '\n';
        const barriosRep = stats.serviciosPorBarrio || {};
        if (Object.keys(barriosRep).length === 0) {
          reporte += '- No hay servicios en el rango' + '\n';
        } else {
          const barriosOrden = Object.entries(barriosRep).sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
          for (const [barrio, datos] of barriosOrden) {
            const pctB = stats.totalServicios > 0 ? ((datos.total / stats.totalServicios) * 100).toFixed(1) : 0;
            reporte += '- ' + barrio + ': ' + datos.total + ' servicios (' + pctB + '%)' + '\n';
            const tiposOrd = Object.entries(datos.tipos || {}).sort((a, b) => b[1] - a[1]);
            for (const [tipo, cant] of tiposOrd) {
              reporte += '    - ' + tipo + ': ' + cant + '\n';
            }
          }
        }

        reporte += '\n';
        reporte += '📊 COMPARATIVA DEL RANGO' + '\n';
        reporte += '====================================' + '\n';
        const tiposComp = Object.entries(stats.serviciosPorNombre || {});
        const barriosComp = Object.entries(stats.serviciosPorBarrio || {});
        const totalServ = stats.totalServicios || 0;
        if (tiposComp.length > 0 || barriosComp.length > 0) {
          const tOrd = [...tiposComp].sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
          const bOrd = [...barriosComp].sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
          const promTipo = tiposComp.length > 0 ? (totalServ / tiposComp.length).toFixed(1) : 0;
          const promBarrio = barriosComp.length > 0 ? (totalServ / barriosComp.length).toFixed(1) : 0;
          reporte += '- Total servicios: ' + totalServ + '\n';
          reporte += '- Tipos distintos: ' + tiposComp.length + '\n';
          reporte += '- Barrios distintos: ' + barriosComp.length + '\n';
          reporte += '- Promedio por tipo: ' + promTipo + '\n';
          reporte += '- Promedio por barrio: ' + promBarrio + '\n';
          if (tOrd[0]) {
            const pctT = totalServ > 0 ? ((tOrd[0][1].total / totalServ) * 100).toFixed(1) : 0;
            reporte += '- Tipo mas frecuente: ' + tOrd[0][0] + ' (' + tOrd[0][1].total + ' - ' + pctT + '%)' + '\n';
          }
          if (bOrd[0]) {
            const pctBB = totalServ > 0 ? ((bOrd[0][1].total / totalServ) * 100).toFixed(1) : 0;
            reporte += '- Barrio con mas servicios: ' + bOrd[0][0] + ' (' + bOrd[0][1].total + ' - ' + pctBB + '%)' + '\n';
          }
          reporte += '\n';
          reporte += 'TOP 5 TIPOS:' + '\n';
          tOrd.slice(0, 5).forEach(([n, d], i) => {
            reporte += '  ' + (i + 1) + '. ' + n + ' -> ' + d.total + '\n';
          });
          reporte += '\n';
          reporte += 'TOP 5 BARRIOS:' + '\n';
          bOrd.slice(0, 5).forEach(([n, d], i) => {
            reporte += '  ' + (i + 1) + '. ' + n + ' -> ' + d.total + '\n';
          });
        } else {
          reporte += '- No hay datos para comparar' + '\n';
        }
        break;

      case 'desconexiones':
        reporte += `🔌 DESCONEXIONES / RECONEXIONES\n`;
        reporte += `- Total Desconexiones: ${stats.totalDesconexiones}\n`;
        reporte += `- Pendientes: ${stats.desconexionesPendientes}\n`;
        reporte += `- Ejecutadas: ${stats.desconexionesEjecutadas}\n`;
        reporte += `- Reconexiones: ${stats.reconexionesRealizadas}\n`;
        break;

        reporte += `📄 RECIBOS SOLICITADOS\n`;
        reporte += `- Total Recibos: ${stats.totalRecibos}\n`;
        reporte += `- Pendientes: ${stats.recibosPendientes}\n`;
        reporte += `- Subidos: ${stats.recibosSubidos}\n`;
        break;

      case 'recuperacion':
        reporte += `📦 RECUPERACIÓN DE EQUIPOS\n`;
        reporte += `- Total Órdenes: ${stats.totalOrdenes}\n`;
        reporte += `- Asignadas: ${stats.ordenesAsignadas}\n`;
        reporte += `- No Retirado: ${stats.ordenesNoRetirado}\n`;
        reporte += `- Retirados: ${stats.ordenesRetirado}\n`;
        reporte += `- Anulados: ${stats.ordenesAnulado}\n`;
        reporte += `- Reconectados: ${stats.ordenesReconectado}\n\n`;
        reporte += `📋 VISITAS\n`;
        reporte += `- Visitas Realizadas: ${stats.visitasRealizadas}\n`;
        reporte += `- Visitas del Mes: ${stats.visitasMes}\n`;
        reporte += `- Clientes Atendidos: ${stats.clientesAtendidos}\n`;
        reporte += `- Promedio Visitas/Orden: ${stats.promedioVisitas}\n`;
        break;

      default:
        reporte += `Sin datos disponibles\n`;
    }

    reporte += `\n════════════════════════════════════\n`;
    reporte += `📅 Período: ${fechaInicioStr} al ${fechaFinStr}\n`;
    reporte += `Reporte generado automáticamente desde RA²P\n`;
    return reporte;
  };

  const getTituloReporte = (tipo) => {
    const titulos = {
      'visitas': 'Visitas',
      'detalle-egresos': 'Detalle de Egresos',
      'balance': 'Ingresos vs Egresos',
      'egresos': 'Egresos por Sector',
      'cajas': 'Caja / Depósitos',
      'transferencias': 'Transferencias',
      'servicios': 'Servicios',
      'desconexiones': 'Desconexiones',
      'recibos': 'Recibos',
      'recuperacion': 'Recuperación de Equipos'
    };
    return titulos[tipo] || 'Estadísticas';
  };

  const StatRow = ({ label, value, icon, color = '#2D3436' }) => (
    <View style={styles.statRow}>
      <View style={styles.statRowLeft}>
        <Ionicons name={icon} size={16} color={color} />
        <Text style={styles.statRowLabel}>{label}</Text>
      </View>
      <Text style={[styles.statRowValue, { color }]}>{value}</Text>
    </View>
  );

  const EmailButton = ({ tipo }) => (
    <TouchableOpacity
      style={styles.emailButton}
      onPress={() => abrirModalCorreo(tipo)}
    >
      <Ionicons name="mail-outline" size={16} color="#FFFFFF" />
      <Text style={styles.emailButtonText}>Enviar Estadísticas</Text>
    </TouchableOpacity>
  );

  const renderContenido = () => {
    switch (subMenuActual) {
      case 'visitas':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📊 Estadísticas de Visitas</Text>
              <EmailButton tipo="visitas" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📌 Totales Generales del Rango</Text>
              <StatRow label="Total Visitas" value={stats.totalVisitas} icon="eye-outline" color="#6C5CE7" />
              <StatRow label="Total Cobrado" value={`$${stats.totalCobrado.toFixed(2)}`} icon="cash-outline" color="#00B894" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📍 Por Barrio</Text>
              {Object.keys(stats.visitasPorBarrio || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay visitas en el rango seleccionado</Text>
              ) : (
                Object.entries(stats.visitasPorBarrio || {})
                  .sort((a, b) => b[1].total - a[1].total)
                  .map(([barrio, datos]) => (
                    <View key={barrio} style={styles.usuarioVisitaItem}>
                      <Text style={styles.usuarioVisitaNombre}>{barrio}</Text>
                      <View style={styles.usuarioVisitaDetalles}>
                        <Text style={styles.usuarioVisitaCantidad}>{datos.total} visitas</Text>
                        <Text style={styles.usuarioVisitaCantidad}>{`$${(datos.cobrado || 0).toFixed(2)}`}</Text>
                      </View>
                    </View>
                  ))
              )}
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>👤 Visitas por Coordinador</Text>
              {Object.keys(stats.visitasPorUsuario || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay visitas de coordinadores registradas</Text>
              ) : (
                Object.entries(stats.visitasPorUsuario || {}).map(([nombre, datos]) => (
                  <View key={nombre} style={styles.usuarioVisitaItem}>
                    <Text style={styles.usuarioVisitaNombre}>{nombre}</Text>
                    <View style={styles.usuarioVisitaDetalles}>
                      <Text style={styles.usuarioVisitaCantidad}>Total: {datos.total}</Text>
                      <Text style={styles.usuarioVisitaCantidad}>{`💰 Cobrado: ${(datos.cobradoTotal || 0).toFixed(2)}`}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          </View>
        );

      case 'cajas':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>💰 Estadísticas de Caja / Depósitos</Text>
              <EmailButton tipo="cajas" />
            </View>
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📌 Depósitos</Text>
              <StatRow label="Total Depósitos" value={stats.totalDepositos} icon="document-text-outline" color="#6C5CE7" />
              <StatRow label="Pendientes" value={stats.depositosPendientes} icon="time-outline" color="#F39C12" />
              <StatRow label="Aprobados" value={stats.depositosAprobados} icon="checkmark-circle-outline" color="#2ECC71" />
              <StatRow label="Rechazados" value={stats.depositosRechazados} icon="close-circle-outline" color="#E74C3C" />
            </View>
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📋 Cuadres de Caja</Text>
              <StatRow label="Total Cuadres" value={stats.totalCaja} icon="document-text-outline" color="#6C5CE7" />
              <StatRow label="Caja Abierta" value={stats.cajaAbierta} icon="lock-open-outline" color="#F39C12" />
              <StatRow label="Caja Cerrada" value={stats.cajaCerrada} icon="lock-closed-outline" color="#2ECC71" />
              <StatRow label="Saldo Total" value={`$${stats.saldoTotalCaja.toFixed(2)}`} icon="cash-outline" color="#6C5CE7" />
            </View>
          </View>
        );

      case 'transferencias':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>🔄 Estadísticas de Transferencias</Text>
              <EmailButton tipo="transferencias" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📊 Resumen General del Rango</Text>
              <StatRow label="Total Transferencias" value={stats.totalTransferencias} icon="swap-horizontal-outline" color="#6C5CE7" />
              <StatRow label="Total Valor Transferido" value={`$${stats.totalValorTransferencias?.toFixed(2) || '0.00'}`} icon="cash-outline" color="#00B894" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>🏦 Transferencias por Banco</Text>
              {Object.keys(stats.transferenciasPorBanco || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay transferencias registradas</Text>
              ) : (
                Object.entries(stats.transferenciasPorBanco || {})
                  .sort((a, b) => b[1].totalValor - a[1].totalValor)
                  .map(([banco, datos]) => (
                    <View key={banco} style={styles.bancoTransferenciaItem}>
                      <View style={styles.bancoTransferenciaHeader}>
                        <Text style={styles.bancoTransferenciaNombre} numberOfLines={1} ellipsizeMode="tail">
                          {banco}
                        </Text>
                        <Text style={styles.bancoTransferenciaTotal}>
                          ${datos.totalValor.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.bancoTransferenciaDetalles}>
                        <Text style={styles.bancoTransferenciaCantidad}>
                          📄 {datos.total} transferencias
                        </Text>
                        <Text style={styles.bancoTransferenciaCantidad}>
                          💰 Promedio: ${(datos.totalValor / datos.total).toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.barraProgresoContainer}>
                        <View
                          style={[
                            styles.barraProgresoFill,
                            {
                              width: `${Math.min((datos.totalValor / (stats.maxValorBanco || 1)) * 100, 100)}%`,
                              backgroundColor: ['#6C5CE7', '#00B894', '#FDCB6E', '#E17055', '#0984E3', '#6C5CE7'][Object.keys(stats.transferenciasPorBanco || {}).indexOf(banco) % 6]
                            }
                          ]}
                        />
                      </View>
                    </View>
                  ))
              )}
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📍 Transferencias por Zona/Sector</Text>
              {Object.keys(stats.transferenciasPorZona || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay transferencias registradas</Text>
              ) : (
                Object.entries(stats.transferenciasPorZona || {})
                  .sort((a, b) => b[1].totalValor - a[1].totalValor)
                  .map(([zona, datos]) => (
                    <View key={zona} style={styles.zonaTransferenciaItem}>
                      <View style={styles.zonaTransferenciaHeader}>
                        <Text style={styles.zonaTransferenciaNombre}>{zona}</Text>
                        <Text style={styles.zonaTransferenciaTotal}>
                          ${datos.totalValor.toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.zonaTransferenciaDetalles}>
                        <Text style={styles.zonaTransferenciaCantidad}>
                          📄 {datos.total} transferencias
                        </Text>
                        <Text style={styles.zonaTransferenciaCantidad}>
                          💰 Promedio: ${(datos.totalValor / datos.total).toFixed(2)}
                        </Text>
                      </View>
                      <View style={styles.barraProgresoContainer}>
                        <View
                          style={[
                            styles.barraProgresoFill,
                            {
                              width: `${Math.min((datos.totalValor / (stats.maxValorZona || 1)) * 100, 100)}%`,
                              backgroundColor: ['#E17055', '#0984E3', '#00B894', '#FDCB6E', '#6C5CE7', '#E17055'][Object.keys(stats.transferenciasPorZona || {}).indexOf(zona) % 6]
                            }
                          ]}
                        />
                      </View>
                    </View>
                  ))
              )}
            </View>

            {/* Por Período y Evolución Diaria eliminados */}
          </View>
        );

      case 'servicios':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>🛠 Estadísticas de Servicios</Text>
              <EmailButton tipo="servicios" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📌 Por Período</Text>
              <StatRow label="Servicios de Hoy" value={stats.serviciosHoy} icon="today-outline" color="#F39C12" />
              <StatRow label="Servicios de la Semana" value={stats.serviciosSemana} icon="calendar-outline" color="#3498DB" />
              <StatRow label="Servicios del Mes" value={stats.serviciosMes} icon="calendar-outline" color="#2ECC71" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📋 Por Estado</Text>
              <StatRow label="🟡 Activos (TOMADO)" value={stats.serviciosActivos} icon="play-circle-outline" color="#F39C12" />
              <StatRow label="🟢 Finalizados (EJECUTADO)" value={stats.serviciosFinalizados} icon="checkmark-circle-outline" color="#2ECC71" />
              <StatRow label="🔴 Pendientes" value={stats.serviciosPendientes} icon="time-outline" color="#E74C3C" />
              <StatRow label="🔵 Retroalimentados" value={stats.totalServicios - stats.serviciosActivos - stats.serviciosFinalizados - stats.serviciosPendientes} icon="chatbubble-outline" color="#3498DB" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📋 Por Tipo de Servicio</Text>
              {Object.keys(stats.serviciosPorNombre || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay servicios registrados</Text>
              ) : (
                Object.entries(stats.serviciosPorNombre || {})
                  .sort((a, b) => (b[1].total || 0) - (a[1].total || 0))
                  .map(([nombre, datos]) => {
                    const total = datos.total || 0;
                    const pct = stats.totalServicios > 0 ? ((total / stats.totalServicios) * 100).toFixed(1) : 0;
                    return (
                      <View key={nombre} style={styles.servicioTipoItem}>
                        <Text style={styles.servicioTipoNombre}>{nombre}</Text>
                        <View style={styles.servicioTipoDetalles}>
                          <Text style={styles.servicioTipoCantidad}>Total: {total} ({pct}%)</Text>
                        </View>
                      </View>
                    );
                  })
              )}
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📍 Por Barrio (con desglose por tipo)</Text>
              {Object.keys(stats.serviciosPorBarrio || {}).length === 0 ? (
                <Text style={styles.emptyText}>No hay servicios en el rango</Text>
              ) : (
                Object.entries(stats.serviciosPorBarrio || {})
                  .sort((a, b) => (b[1].total || 0) - (a[1].total || 0))
                  .map(([barrio, datos]) => {
                    const pct = stats.totalServicios > 0 ? ((datos.total / stats.totalServicios) * 100).toFixed(1) : 0;
                    const tiposOrdenados = Object.entries(datos.tipos || {}).sort((a, b) => b[1] - a[1]);
                    return (
                      <View key={barrio} style={styles.servicioTipoItem}>
                        <Text style={styles.servicioTipoNombre}>📍 {barrio} → {datos.total} servicios ({pct}%)</Text>
                        <View style={{ marginTop: 6, marginLeft: 8 }}>
                          {tiposOrdenados.map(([tipo, cant]) => (
                            <Text key={tipo} style={{ fontSize: 12, color: '#636E72', marginBottom: 2 }}>
                              • {tipo}: {cant}
                            </Text>
                          ))}
                        </View>
                      </View>
                    );
                  })
              )}
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📊 Comparativa del Rango</Text>
              {(() => {
                const tipos = Object.entries(stats.serviciosPorNombre || {});
                const barrios = Object.entries(stats.serviciosPorBarrio || {});
                if (tipos.length === 0 && barrios.length === 0) return <Text style={styles.emptyText}>No hay datos</Text>;
                const tiposOrden = [...tipos].sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
                const barriosOrden = [...barrios].sort((a, b) => (b[1].total || 0) - (a[1].total || 0));
                const totalServ = stats.totalServicios || 0;
                const tipoTop = tiposOrden[0];
                const tipoBottom = tiposOrden[tiposOrden.length - 1];
                const barrioTop = barriosOrden[0];
                const barrioBottom = barriosOrden[barriosOrden.length - 1];
                const promTipo = tipos.length > 0 ? (totalServ / tipos.length).toFixed(1) : 0;
                const promBarrio = barrios.length > 0 ? (totalServ / barrios.length).toFixed(1) : 0;
                return (
                  <View>
                    <Text style={{ fontSize: 13, color: '#636E72', marginBottom: 4 }}>Total servicios: <Text style={{ fontWeight: '700', color: '#0984E3' }}>{totalServ}</Text></Text>
                    <Text style={{ fontSize: 13, color: '#636E72', marginBottom: 4 }}>Tipos distintos: <Text style={{ fontWeight: '700' }}>{tipos.length}</Text> | Barrios distintos: <Text style={{ fontWeight: '700' }}>{barrios.length}</Text></Text>
                    <Text style={{ fontSize: 13, color: '#636E72', marginBottom: 4 }}>Promedio por tipo: <Text style={{ fontWeight: '700' }}>{promTipo}</Text> | Promedio por barrio: <Text style={{ fontWeight: '700' }}>{promBarrio}</Text></Text>
                    <View style={{ height: 1, backgroundColor: '#DFE6E9', marginVertical: 8 }} />
                    {tipoTop && (
                      <Text style={{ fontSize: 13, color: '#2D3436', marginBottom: 4 }}>✅ Tipo más frecuente: <Text style={{ fontWeight: '700', color: '#00B894' }}>{tipoTop[0]}</Text> → {tipoTop[1].total} ({totalServ > 0 ? ((tipoTop[1].total / totalServ) * 100).toFixed(1) : 0}%)</Text>
                    )}
                    {tipoBottom && tipos.length > 1 && (
                      <Text style={{ fontSize: 13, color: '#2D3436', marginBottom: 4 }}>⚠️ Tipo menos frecuente: <Text style={{ fontWeight: '700', color: '#E17055' }}>{tipoBottom[0]}</Text> → {tipoBottom[1].total}</Text>
                    )}
                    {barrioTop && (
                      <Text style={{ fontSize: 13, color: '#2D3436', marginBottom: 4 }}>📍 Barrio con más servicios: <Text style={{ fontWeight: '700', color: '#0984E3' }}>{barrioTop[0]}</Text> → {barrioTop[1].total} ({totalServ > 0 ? ((barrioTop[1].total / totalServ) * 100).toFixed(1) : 0}%)</Text>
                    )}
                    {barrioBottom && barrios.length > 1 && (
                      <Text style={{ fontSize: 13, color: '#2D3436', marginBottom: 4 }}>📍 Barrio con menos servicios: <Text style={{ fontWeight: '700', color: '#E17055' }}>{barrioBottom[0]}</Text> → {barrioBottom[1].total}</Text>
                    )}
                    <View style={{ height: 1, backgroundColor: '#DFE6E9', marginVertical: 8 }} />
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#2D3436', marginBottom: 4 }}>🏆 Top 5 Tipos</Text>
                    {tiposOrden.slice(0, 5).map(([n, d], i) => (
                      <Text key={n} style={{ fontSize: 12, color: '#636E72', marginBottom: 2 }}>{i + 1}. {n} → {d.total}</Text>
                    ))}
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#2D3436', marginTop: 10, marginBottom: 4 }}>🏆 Top 5 Barrios</Text>
                    {barriosOrden.slice(0, 5).map(([n, d], i) => (
                      <Text key={n} style={{ fontSize: 12, color: '#636E72', marginBottom: 2 }}>{i + 1}. {n} → {d.total}</Text>
                    ))}
                  </View>
                );
              })()}
            </View>

            </View>
        );

      case 'desconexiones':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>🔌 Estadísticas de Desconexiones / Reconexiones</Text>
              <EmailButton tipo="desconexiones" />
            </View>
            <StatRow label="Total Desconexiones" value={stats.totalDesconexiones} icon="power-outline" color="#6C5CE7" />
            <StatRow label="Pendientes" value={stats.desconexionesPendientes} icon="time-outline" color="#F39C12" />
            <StatRow label="Ejecutadas" value={stats.desconexionesEjecutadas} icon="checkmark-circle-outline" color="#2ECC71" />
            <StatRow label="Reconexiones" value={stats.reconexionesRealizadas} icon="wifi-outline" color="#3498DB" />
          </View>
        );

      case 'egresos':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>💸 Egresos por Sector</Text>
              <EmailButton tipo="egresos" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>💰 Gran Total Egresos</Text>
              <StatRow label="Total" value={'$' + (stats.totalEgresos || 0).toFixed(2)} icon="cash-outline" color="#E74C3C" />
            </View>

            {['TOLA', 'CHILIBULO', 'MAGDALENA'].map((zona) => {
              const data = stats.egresosPorSector?.[zona] || { porMotivo: {}, totalEgresos: 0, totalCount: 0 };
              const motivosKeys = Object.keys(data.porMotivo || {});
              return (
                <View key={zona} style={styles.subSection}>
                  <Text style={styles.subSectionTitle}>📍 {zona} ({data.totalCount} egresos)</Text>
                  <StatRow
                    label="Total Egresos"
                    value={'$' + (data.totalEgresos || 0).toFixed(2)}
                    icon="cash-outline"
                    color="#E74C3C"
                  />
                  {motivosKeys.length === 0 ? (
                    <Text style={styles.emptyText}>Sin egresos en este rango</Text>
                  ) : (
                    motivosKeys.map((motivo) => {
                      const m = data.porMotivo[motivo];
                      return (
                        <View key={motivo} style={styles.egresoMotivoRow}>
                          <Text style={styles.egresoMotivoLabel}>{motivo}</Text>
                          <Text style={styles.egresoMotivoCount}>{m.count} egresos</Text>
                          <Text style={styles.egresoMotivoTotal}>{'$' + m.total.toFixed(2)}</Text>
                        </View>
                      );
                    })
                  )}
                </View>
              );
            })}
          </View>
        );

      case 'detalle-egresos':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📋 Detalle de Egresos</Text>
              <EmailButton tipo="detalle-egresos" />
              <TouchableOpacity style={styles.csvButton} onPress={descargarCSV}>
                <Ionicons name="download-outline" size={16} color="#FFFFFF" />
                <Text style={styles.csvButtonText}>Excel</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>💰 Total General: ${(stats.totalEgresosDetalle || 0).toFixed(2)} ({stats.totalCountEgresosDetalle || 0} egresos)</Text>
            </View>

            {['TOLA', 'CHILIBULO', 'MAGDALENA'].map((zona) => {
              const egresosZona = (stats.egresosDetalle || []).filter(e => e.zona === zona);
              const totalZona = egresosZona.reduce((sum, e) => sum + (e.monto || 0), 0);
              return (
                <View key={zona} style={styles.subSection}>
                  <View style={styles.detalleZonaHeader}>
                    <Text style={styles.detalleZonaTitle}>📍 {zona}</Text>
                    <Text style={styles.detalleZonaTotal}>${totalZona.toFixed(2)} ({egresosZona.length})</Text>
                  </View>
                  {egresosZona.length === 0 ? (
                    <Text style={styles.emptyText}>Sin egresos</Text>
                  ) : (
                    egresosZona.map((e, idx) => (
                      <View key={idx} style={styles.detalleEgresoCard}>
                        <View style={styles.detalleEgresoHeader}>
                          <Text style={styles.detalleEgresoMotivo}>{e.motivo}</Text>
                          <Text style={styles.detalleEgresoMonto}>${e.monto.toFixed(2)}</Text>
                        </View>
                        <Text style={styles.detalleEgresoObs}>{e.observacion || '(sin observación)'}</Text>
                        <Text style={styles.detalleEgresoFecha}>{e.fechaCuadre || e.fecha}</Text>
                      </View>
                    ))
                  )}
                </View>
              );
            })}
          </View>
        );

      case 'balance':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📊 Ingresos vs Egresos</Text>
              <EmailButton tipo="balance" />
            </View>

            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>💰 Gran Total</Text>
              <StatRow label="Ingresos" value={'$' + (stats.granIngresos || 0).toFixed(2)} icon="arrow-up-circle-outline" color="#27AE60" />
              <StatRow label="Egresos" value={'$' + (stats.granEgresos || 0).toFixed(2)} icon="arrow-down-circle-outline" color="#E74C3C" />
              <StatRow label="Balance" value={'$' + (stats.granBalance || 0).toFixed(2)} icon="wallet-outline" color={(stats.granBalance || 0) >= 0 ? '#27AE60' : '#E74C3C'} />
            </View>

            {['TOLA', 'CHILIBULO', 'MAGDALENA'].map((zona) => {
              const data = stats.ingresosVsEgresos?.[zona] || { ingresos: { total: 0, count: 0 }, egresos: { total: 0, count: 0 }, balance: 0, totalCuadres: 0 };
              return (
                <View key={zona} style={styles.subSection}>
                  <Text style={styles.subSectionTitle}>📍 {zona} ({data.totalCuadres} cuadres)</Text>
                  <View style={styles.balanceRow}>
                    <View style={styles.balanceCol}>
                      <Text style={styles.balanceLabel}>Ingresos</Text>
                      <Text style={styles.balanceIngreso}>{'$' + (data.ingresos?.total || 0).toFixed(2)}</Text>
                      <Text style={styles.balanceCount}>{data.ingresos?.count || 0} movs</Text>
                    </View>
                    <View style={styles.balanceCol}>
                      <Text style={styles.balanceLabel}>Egresos</Text>
                      <Text style={styles.balanceEgreso}>{'$' + (data.egresos?.total || 0).toFixed(2)}</Text>
                      <Text style={styles.balanceCount}>{data.egresos?.count || 0} movs</Text>
                    </View>
                    <View style={styles.balanceCol}>
                      <Text style={styles.balanceLabel}>Balance</Text>
                      <Text style={[styles.balanceTotal, { color: (data.balance || 0) >= 0 ? '#27AE60' : '#E74C3C' }]}>{'$' + (data.balance || 0).toFixed(2)}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        );

      case 'recibos':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📄 Estadísticas de Recibos</Text>
              <EmailButton tipo="recibos" />
            </View>
            <StatRow label="Total Recibos" value={stats.totalRecibos} icon="document-text-outline" color="#6C5CE7" />
            <StatRow label="Pendientes" value={stats.recibosPendientes} icon="time-outline" color="#F39C12" />
            <StatRow label="Subidos" value={stats.recibosSubidos} icon="cloud-upload-outline" color="#2ECC71" />
          </View>
        );

      case 'recuperacion':
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📦 Estadísticas de Recuperación de Equipos</Text>
              <EmailButton tipo="recuperacion" />
            </View>
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📌 Órdenes</Text>
              <StatRow label="Total Órdenes" value={stats.totalOrdenes} icon="document-text-outline" color="#6C5CE7" />
              <StatRow label="Asignadas" value={stats.ordenesAsignadas} icon="time-outline" color="#F39C12" />
              <StatRow label="No Retirado" value={stats.ordenesNoRetirado} icon="alert-circle-outline" color="#E74C3C" />
              <StatRow label="Retirados" value={stats.ordenesRetirado} icon="checkmark-circle-outline" color="#2ECC71" />
              <StatRow label="Anulados" value={stats.ordenesAnulado} icon="close-circle-outline" color="#E74C3C" />
              <StatRow label="Reconectados" value={stats.ordenesReconectado} icon="wifi-outline" color="#3498DB" />
            </View>
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📋 Visitas</Text>
              <StatRow label="Visitas Realizadas" value={stats.visitasRealizadas} icon="eye-outline" color="#6C5CE7" />
              <StatRow label="Visitas del Mes" value={stats.visitasMes} icon="calendar-outline" color="#6C5CE7" />
              <StatRow label="Clientes Atendidos" value={stats.clientesAtendidos} icon="people-outline" color="#2ECC71" />
              <StatRow label="Promedio Visitas/Orden" value={stats.promedioVisitas} icon="stats-chart-outline" color="#F39C12" />
            </View>
          </View>
        );

      default:
        return (
          <View style={styles.vistaContainer}>
            <View style={styles.vistaHeader}>
              <Text style={styles.vistaTitle}>📊 Resumen General</Text>
            </View>
            <View style={styles.totalCard}>
              <View style={styles.totalGrid}>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.totalOrdenes}</Text>
                  <Text style={styles.totalSubLabel}>Órdenes</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.visitasHoy}</Text>
                  <Text style={styles.totalSubLabel}>Visitas Hoy</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.totalUsuarios}</Text>
                  <Text style={styles.totalSubLabel}>Usuarios</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.saldoTotalCaja.toFixed(2)}</Text>
                  <Text style={styles.totalSubLabel}>Saldo Caja</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.totalServicios}</Text>
                  <Text style={styles.totalSubLabel}>Servicios</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalNumber}>{stats.totalTransferencias}</Text>
                  <Text style={styles.totalSubLabel}>Transferencias</Text>
                </View>
              </View>
            </View>
            <View style={styles.subSection}>
              <Text style={styles.subSectionTitle}>📌 Últimas Actividades</Text>
              {recentActivity.slice(0, 3).map((item, index) => (
                <View key={index} style={styles.recentItem}>
                  <Text style={styles.recentCliente}>{item.cliente?.nombre || 'Sin nombre'}</Text>
                  <Text style={styles.recentDate}>
                    {new Date(item.fechaSubida || item.createdAt).toLocaleDateString('es-EC')}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        );

    }
  };

  const SubMenu = () => (
    <View style={styles.subMenuContainer}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.subMenuScroll}>
        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'resumen' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('resumen')}
        >
          <Ionicons name="home-outline" size={16} color={subMenuActual === 'resumen' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'resumen' && styles.subMenuItemTextActive]}>Resumen</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'visitas' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('visitas')}
        >
          <Ionicons name="eye-outline" size={16} color={subMenuActual === 'visitas' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'visitas' && styles.subMenuItemTextActive]}>Visitas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'cajas' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('cajas')}
        >
          <Ionicons name="cash-outline" size={16} color={subMenuActual === 'cajas' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'cajas' && styles.subMenuItemTextActive]}>Cajas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'egresos' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('egresos')}
        >
          <Ionicons name="trending-down-outline" size={16} color={subMenuActual === 'egresos' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'egresos' && styles.subMenuItemTextActive]}>Egresos</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'detalle-egresos' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('detalle-egresos')}
        >
          <Ionicons name="list-outline" size={16} color={subMenuActual === 'detalle-egresos' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'detalle-egresos' && styles.subMenuItemTextActive]}>Detalle Egresos</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'balance' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('balance')}
        >
          <Ionicons name="analytics-outline" size={16} color={subMenuActual === 'balance' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'balance' && styles.subMenuItemTextActive]}>Balance</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'transferencias' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('transferencias')}
        >
          <Ionicons name="swap-horizontal-outline" size={16} color={subMenuActual === 'transferencias' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'transferencias' && styles.subMenuItemTextActive]}>Transferencias</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'servicios' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('servicios')}
        >
          <Ionicons name="construct-outline" size={16} color={subMenuActual === 'servicios' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'servicios' && styles.subMenuItemTextActive]}>Servicios</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'desconexiones' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('desconexiones')}
        >
          <Ionicons name="power-outline" size={16} color={subMenuActual === 'desconexiones' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'desconexiones' && styles.subMenuItemTextActive]}>Desconexiones</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'recibos' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('recibos')}
        >
          <Ionicons name="document-text-outline" size={16} color={subMenuActual === 'recibos' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'recibos' && styles.subMenuItemTextActive]}>Recibos</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.subMenuItem, subMenuActual === 'recuperacion' && styles.subMenuItemActive]}
          onPress={() => setSubMenuActual('recuperacion')}
        >
          <Ionicons name="hardware-chip-outline" size={16} color={subMenuActual === 'recuperacion' ? '#6C5CE7' : '#636E72'} />
          <Text style={[styles.subMenuItemText, subMenuActual === 'recuperacion' && styles.subMenuItemTextActive]}>Recuperación</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6C5CE7" />
        <Text style={styles.loadingText}>Cargando dashboard...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.welcomeText}>📊 Dashboard</Text>
          <Text style={styles.userName}>{user?.nombre || user?.email || 'Usuario'}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{user?.rol || 'Sin rol'}</Text>
          </View>
        </View>
        <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
          <Ionicons name="refresh-outline" size={28} color="#6C5CE7" />
        </TouchableOpacity>
      </View>

      <View style={styles.filterContainer}>
        <Text style={styles.filterLabel}>📅 Rango de fechas:</Text>
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={() => { setDatePickerMode('start'); setShowDatePicker(true); }}
          >
            <Ionicons name="calendar-outline" size={16} color="#6C5CE7" />
            <Text style={styles.filterButtonText}>{formatDate(fechaInicio)}</Text>
          </TouchableOpacity>
          <Text style={styles.filterSeparator}>→</Text>
          <TouchableOpacity
            style={styles.filterButton}
            onPress={() => { setDatePickerMode('end'); setShowDatePicker(true); }}
          >
            <Ionicons name="calendar-outline" size={16} color="#6C5CE7" />
            <Text style={styles.filterButtonText}>{formatDate(fechaFin)}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.filterQuickActions}>
          <TouchableOpacity style={styles.quickFilterButton} onPress={() => aplicarFiltroRapido(0)}>
            <Text style={styles.quickFilterText}>Hoy</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickFilterButton} onPress={() => aplicarFiltroRapido(7)}>
            <Text style={styles.quickFilterText}>7 días</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickFilterButton} onPress={() => aplicarFiltroRapido(30)}>
            <Text style={styles.quickFilterText}>30 días</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.quickFilterButton} onPress={() => aplicarFiltroRapido(90)}>
            <Text style={styles.quickFilterText}>3 meses</Text>
          </TouchableOpacity>
        </View>
      </View>

      {showDatePicker && (
        <DateTimePicker
          value={datePickerMode === 'start' ? fechaInicio : fechaFin}
          mode="date"
          display="default"
          onChange={handleDateChange}
        />
      )}

      <SubMenu />

      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {renderContenido()}

        <View style={styles.footer}>
          <Text style={styles.footerText}>RA²P v2.0</Text>
          <Text style={styles.footerSubtext}>Dashboard en tiempo real - {new Date().toLocaleDateString('es-EC')}</Text>
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalCorreoVisible}
        onRequestClose={() => setModalCorreoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>📧 Enviar Reporte por Correo</Text>
            <Text style={styles.modalSubtitle}>
              Reporte: {getTituloReporte(tipoReporte)}
            </Text>
            <Text style={styles.modalSubtitle}>
              📅 {formatDate(fechaInicio)} al {formatDate(fechaFin)}
            </Text>

            <Text style={styles.modalLabel}>👥 Seleccionar usuarios:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="🔍 Buscar por nombre o correo..."
              value={busquedaUsuario}
              onChangeText={buscarUsuarios}
            />

            <FlatList
              data={usuariosFiltrados}
              keyExtractor={(item) => item._id}
              style={styles.usuariosList}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.usuarioItem,
                    usuariosSeleccionados.find(u => u._id === item._id) && styles.usuarioItemSelected
                  ]}
                  onPress={() => toggleUsuarioSeleccionado(item)}
                >
                  <View>
                    <Text style={styles.usuarioNombre}>{item.nombre || item.email}</Text>
                    <Text style={styles.usuarioEmail}>{item.email}</Text>
                  </View>
                  {usuariosSeleccionados.find(u => u._id === item._id) && (
                    <Ionicons name="checkmark-circle" size={24} color="#00B894" />
                  )}
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <Text style={styles.emptyText}>No se encontraron usuarios</Text>
              }
            />

            <Text style={styles.modalLabel}>✉️ Correo adicional:</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="correo@ejemplo.com"
              value={emailAdicional}
              onChangeText={setEmailAdicional}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.modalInfo}>
              {usuariosSeleccionados.length} usuario(s) seleccionado(s)
              {emailAdicional ? ` + ${emailAdicional}` : ''}
            </Text>

            <View style={styles.modalBotones}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalCancelar]}
                onPress={() => {
                  setModalCorreoVisible(false);
                  setUsuariosSeleccionados([]);
                  setEmailAdicional('');
                }}
                disabled={enviandoCorreo}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalEnviar]}
                onPress={abrirCorreoConReporte}
                disabled={enviandoCorreo}
              >
                {enviandoCorreo ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalButtonText}>📧 Abrir en App de Correo</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F7FA',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#636E72',
  },
  scrollContent: {
    paddingBottom: 30,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 15,
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  welcomeText: {
    fontSize: 14,
    color: '#636E72',
  },
  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2D3436',
  },
  roleBadge: {
    marginTop: 4,
    backgroundColor: '#6C5CE720',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  roleText: {
    fontSize: 11,
    color: '#6C5CE7',
    fontWeight: '600',
  },
  refreshButton: {
    padding: 5,
  },
  filterContainer: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2D3436',
    marginBottom: 8,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F5F7FA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E8ECF1',
  },
  filterButtonText: {
    fontSize: 13,
    color: '#2D3436',
  },
  filterSeparator: {
    fontSize: 16,
    color: '#636E72',
  },
  filterQuickActions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  quickFilterButton: {
    backgroundColor: '#F5F7FA',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF1',
  },
  quickFilterText: {
    fontSize: 12,
    color: '#636E72',
    fontWeight: '500',
  },
  subMenuContainer: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    paddingVertical: 8,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  subMenuScroll: {
    paddingHorizontal: 12,
    gap: 4,
  },
  subMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
    backgroundColor: '#F5F7FA',
    marginRight: 6,
  },
  subMenuItemActive: {
    backgroundColor: '#6C5CE720',
  },
  subMenuItemText: {
    fontSize: 13,
    color: '#636E72',
    fontWeight: '500',
  },
  subMenuItemTextActive: {
    color: '#6C5CE7',
    fontWeight: '600',
  },
  totalCard: {
    backgroundColor: '#6C5CE7',
    padding: 16,
    borderRadius: 16,
    shadowColor: '#6C5CE7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 12,
  },
  totalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  totalItem: {
    width: '31%',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    padding: 8,
    borderRadius: 8,
    marginBottom: 6,
  },
  totalNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  totalSubLabel: {
    fontSize: 9,
    color: '#FFFFFF90',
    marginTop: 1,
  },
  vistaContainer: {
    paddingHorizontal: 16,
  },
  vistaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    flexWrap: 'wrap',
  },
  vistaTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D3436',
  },
  egresoMotivoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  egresoMotivoLabel: {
    flex: 1,
    fontSize: 13,
    color: '#2D3436',
    fontWeight: '500',
  },
  egresoMotivoCount: {
    fontSize: 12,
    color: '#636E72',
    marginRight: 8,
  },
  egresoMotivoTotal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#E74C3C',
  },
  balanceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  balanceCol: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  balanceLabel: {
    fontSize: 11,
    color: '#636E72',
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  balanceIngreso: {
    fontSize: 14,
    fontWeight: '700',
    color: '#27AE60',
  },
  balanceEgreso: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E74C3C',
  },
  balanceTotal: {
    fontSize: 14,
    fontWeight: '700',
  },
  balanceCount: {
    fontSize: 10,
    color: '#95A5A6',
    marginTop: 2,
  },
  detalleEgresoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#E74C3C',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  detalleEgresoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  detalleEgresoZona: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6C5CE7',
    backgroundColor: '#F0EBFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  detalleEgresoMonto: {
    fontSize: 15,
    fontWeight: '700',
    color: '#E74C3C',
  },
  detalleEgresoMotivo: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2D3436',
    marginTop: 4,
  },
  detalleEgresoObs: {
    fontSize: 12,
    color: '#636E72',
    marginTop: 2,
  },
  detalleEgresoFecha: {
    fontSize: 11,
    color: '#95A5A6',
    marginTop: 4,
  },
  csvButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#27AE60',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
    marginLeft: 8,
  },
  csvButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  detalleZonaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detalleZonaTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6C5CE7',
  },
  detalleZonaTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#E74C3C',
  },
  emailButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#00B894',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  emailButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  statRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statRowLabel: {
    fontSize: 13,
    color: '#636E72',
  },
  statRowValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  subSection: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  subSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3436',
    marginBottom: 6,
  },
  servicioTipoItem: {
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
    marginBottom: 6,
  },
  servicioTipoNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3436',
    marginBottom: 4,
  },
  servicioTipoDetalles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  servicioTipoCantidad: {
    fontSize: 12,
    color: '#636E72',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8ECF1',
  },
  usuarioVisitaItem: {
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
    marginBottom: 6,
  },
  usuarioVisitaNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3436',
    marginBottom: 4,
  },
  usuarioVisitaDetalles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  usuarioVisitaCantidad: {
    fontSize: 12,
    color: '#636E72',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8ECF1',
  },
  usuarioVisitaCobrado: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#E8ECF1',
  },
  usuarioVisitaCobradoText: {
    fontSize: 12,
    color: '#00B894',
    fontWeight: '500',
  },
  bancoTransferenciaItem: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  bancoTransferenciaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  bancoTransferenciaNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3436',
    flex: 1,
    marginRight: 8,
  },
  bancoTransferenciaTotal: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#6C5CE7',
  },
  bancoTransferenciaDetalles: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  bancoTransferenciaCantidad: {
    fontSize: 12,
    color: '#636E72',
  },
  zonaTransferenciaItem: {
    backgroundColor: '#F8F9FA',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  zonaTransferenciaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  zonaTransferenciaNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2D3436',
    flex: 1,
    marginRight: 8,
  },
  zonaTransferenciaTotal: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#E17055',
  },
  zonaTransferenciaDetalles: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 6,
  },
  zonaTransferenciaCantidad: {
    fontSize: 12,
    color: '#636E72',
  },
  barraProgresoContainer: {
    height: 4,
    backgroundColor: '#E8ECF1',
    borderRadius: 2,
    overflow: 'hidden',
  },
  barraProgresoFill: {
    height: '100%',
    borderRadius: 2,
  },
  evolucionContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    paddingVertical: 10,
    minHeight: 80,
  },
  evolucionDia: {
    alignItems: 'center',
  },
  evolucionFecha: {
    fontSize: 10,
    color: '#636E72',
    marginBottom: 4,
  },
  evolucionValor: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#6C5CE7',
    marginBottom: 2,
  },
  evolucionCantidad: {
    fontSize: 10,
    color: '#999',
  },
  recentItem: {
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
    marginBottom: 4,
  },
  recentCliente: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2D3436',
  },
  recentDate: {
    fontSize: 12,
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2D3436',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#636E72',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2D3436',
    marginTop: 10,
    marginBottom: 6,
  },
  modalInput: {
    backgroundColor: '#F5F7FA',
    padding: 12,
    borderRadius: 10,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#E8ECF1',
  },
  usuariosList: {
    maxHeight: 200,
    marginVertical: 8,
  },
  usuarioItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
    marginBottom: 4,
  },
  usuarioItemSelected: {
    backgroundColor: '#E8F8F5',
    borderWidth: 1,
    borderColor: '#00B894',
  },
  usuarioNombre: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2D3436',
  },
  usuarioEmail: {
    fontSize: 12,
    color: '#636E72',
  },
  modalInfo: {
    fontSize: 13,
    color: '#636E72',
    textAlign: 'center',
    marginVertical: 8,
  },
  modalBotones: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalCancelar: {
    backgroundColor: '#DFE6E9',
  },
  modalEnviar: {
    backgroundColor: '#6C5CE7',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
    fontSize: 15,
  },
  emptyText: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    padding: 20,
  },
  footer: {
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 10,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#636E72',
  },
  footerSubtext: {
    fontSize: 10,
    color: '#B2BEC3',
    marginTop: 2,
  },
});

export default DashboardScreen;