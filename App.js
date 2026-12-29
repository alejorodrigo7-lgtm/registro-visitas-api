import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Linking } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();
import { createStackNavigator } from '@react-navigation/stack';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { initDatabase } from './src/services/database';
import { iniciarSincronizacionAutomatica, detenerSincronizacionAutomatica } from './src/services/syncService';
import { iniciarSeguimientoUbicacion, detenerSeguimientoUbicacion } from './src/services/ubicacionService';
import ScreenCaptureBlocker from './src/components/ScreenCaptureBlocker';

// ============================================
// ðŸ“¦ IMPORTAR SERVICIOS SEGÃšN PLATAFORMA
// ============================================
let setupNotificationListeners;
let checkUpdateOnStart;

if (Platform.OS === 'web') {
  // Web: usar mocks
  const notificationServiceWeb = require('./src/services/notificationService.web');
  setupNotificationListeners = notificationServiceWeb.setupNotificationListeners;
  checkUpdateOnStart = () => console.log('ðŸŒ OTA updates: no disponibles en web');
} else {
  // Nativo: usar servicios reales
  const notificationService = require('./src/services/notificationService');
  setupNotificationListeners = notificationService.setupNotificationListeners;
  const updateService = require('./src/services/updateService');
  checkUpdateOnStart = updateService.checkUpdateOnStart;
}

// Pantallas principales
import RoleSelection from './src/screens/RoleSelection';
import Login from './src/screens/Login';
import MenuPrincipal from './src/screens/MenuPrincipal';
import RegistroVisita from './src/screens/RegistroVisita';
import GestionUsuarios from './src/screens/GestionUsuarios';
import GestionHorarios from './src/screens/GestionHorarios';
import Alertas from './src/screens/Alertas';

// âœ… NUEVAS PANTALLAS
import NotificacionesScreen from './src/screens/NotificacionesScreen';
import DashboardScreen from './src/screens/DashboardScreen';
import AjustesScreen from './src/screens/AjustesScreen';
import HistorialScreen from './src/screens/HistorialScreen';

// Transferencias
import TransferenciasMenu from './src/screens/TransferenciasMenu';
import SubirTransferencia from './src/screens/SubirTransferencia';
import ConfirmacionTransferencias from './src/screens/ConfirmacionTransferencias';
import IngresoTransferencias from './src/screens/IngresoTransferencias';
import RevisionTransferencias from './src/screens/RevisionTransferencias';
// âœ… NUEVA: TRANSFERENCIAS DENEGADAS
import TransferenciasDenegadas from './src/screens/TransferenciasDenegadas';
import RecibosCajaMenu from './src/screens/RecibosCajaMenu';
import IngresoRecibo from './src/screens/IngresoRecibo';
import RecibosPorDigitar from './src/screens/RecibosPorDigitar';
import RecibosDigitados from './src/screens/RecibosDigitados';
import RevisionRecibos from './src/screens/RevisionRecibos';
import RecaudoInformacion from './src/screens/RecaudoInformacion';
import RecepcionRecaudo from './src/screens/RecepcionRecaudo';
import RevisionResoluciones from './src/screens/RevisionResoluciones';

// Servicios
import ServiciosMenu from './src/screens/ServiciosMenu';
import TomarServicio from './src/screens/TomarServicio';
import EjecucionServicio from './src/screens/EjecucionServicio';
import RetroalimentacionServicio from './src/screens/RetroalimentacionServicio';
import RevisionServicios from './src/screens/RevisionServicios';
import BuscarServicio from './src/screens/BuscarServicio';
import ServiciosGestion from './src/screens/ServiciosGestion';
import RevisionGestion from './src/screens/RevisionGestion';

// Cajas
import CajasMenu from './src/screens/CajasMenu';
import IngresoCaja from './src/screens/IngresoCaja';
import SaldosDisponibles from './src/screens/SaldosDisponibles';
import DetalleSaldo from './src/screens/DetalleSaldo';
import EdicionCajas from './src/screens/EdicionCajas';
import DepositosMenu from './src/screens/DepositosMenu';
import SubirDeposito from './src/screens/SubirDeposito';
import RevisarDepositos from './src/screens/RevisarDepositos';
// âœ… NUEVA: CUADRE DE CAJA
import CuadreCajas from './src/screens/CuadreCajas';
// NUEVOS: Ingresos Oficinas
import IngresoOficinaTola from './src/screens/IngresoOficinaTola';
import IngresoMensual from './src/screens/IngresoMensual';
import IngresoOtrasOficinas from './src/screens/IngresoOtrasOficinas';
import RevisionIngresosOficinas from './src/screens/RevisionIngresosOficinas';

// Reportes
import Reportes from './src/screens/Reportes';

// Bodegas
import BodegaMenu from './src/screens/BodegaMenu';
import CrearBodega from './src/screens/CrearBodega';
import AsignarMaterial from './src/screens/AsignarMaterial';
import RevisionBodegas from './src/screens/RevisionBodegas';

// Mapas
import MapasMenu from './src/screens/MapasMenu';
import MapaAnalisis from './src/screens/MapaAnalisis';
import MapaReal from './src/screens/MapaReal';
import MapaKMZ from './src/screens/MapaKMZ';

// Monserrath
import MonserrathScreen from './src/screens/MonserrathScreen';
import ReporteMonserrath from './src/screens/ReporteMonserrath';

// Asistencia
import AsistenciaScreen from './src/screens/AsistenciaScreen';
import PedirAusenciaScreen from './src/screens/PedirAusenciaScreen';
import GestionAusencias from './src/screens/GestionAusencias';
import ReporteAsistencia from './src/screens/ReporteAsistencia';
import ReporteAusencias from './src/screens/ReporteAusencias';

// Usuarios
import CrearCliente from './src/screens/CrearCliente';
import CambiarContrasena from './src/screens/CambiarContrasena';

// ============================================
// ðŸ”Œ DESCONEXIONES/RECONEXIONES
// ============================================
import DesconexionesMenu from './src/screens/DesconexionesMenu';
import RegistrarDesconexion from './src/screens/RegistrarDesconexion';
import RegistrarReconexion from './src/screens/RegistrarReconexion';
import Ejecucion from './src/screens/Ejecucion';
import BuscarDesRec from './src/screens/BuscarDesRec';

// ============================================
// ðŸ“„ SOLICITAR RECIBO
// ============================================
import SolicitarReciboMenu from './src/screens/SolicitarReciboMenu';
import SolicitarRecibo from './src/screens/SolicitarRecibo';
import SubirRecibo from './src/screens/SubirRecibo';
import DescargarRecibo from './src/screens/DescargarRecibo';
import SolicitudesDenegadas from './src/screens/SolicitudesDenegadas';

// ============================================
// ðŸ“¦ RECUPERACIÃ“N DE EQUIPOS
// ============================================
import RecuperacionMenu from './src/screens/RecuperacionMenu';
import SubirOrden from './src/screens/SubirOrden';
import EjecutarOrden from './src/screens/EjecutarOrden';
import PendientesRetirar from './src/screens/PendientesRetirar';
import Retirados from './src/screens/Retirados';
import RevisarOrdenes from './src/screens/RevisarOrdenes';

const Stack = createStackNavigator();

// ============================================
// ðŸŽ¨ NAVEGADOR CON TEMA
// ============================================
const ThemedNavigation = () => {
  const { theme } = useTheme();
  const { colors } = theme;

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={{
        prefixes: ['com.ra2p.app://', 'ra2p://'],
        config: {
          screens: {
            TransferenciasDenegadas: 'TransferenciasDenegadas',
            RevisionResoluciones: 'RevisionResoluciones',
            RevisionServicios: 'RevisionServicios',
            Ajustes: 'Ajustes',
            Notificaciones: 'Notificaciones',
            Dashboard: 'Dashboard',
            CajasMenu: 'CajasMenu',
            ServiciosMenu: 'ServiciosMenu',
            TransferenciasMenu: 'TransferenciasMenu',
            RegistroVisita: 'RegistroVisita',
            DesconexionesMenu: 'DesconexionesMenu',
            RevisionGestion: 'RevisionGestion',
            GestionHorarios: 'GestionHorarios',
            RecibosCajaMenu: 'RecibosCajaMenu',
            IngresoRecibo: 'IngresoRecibo',
            RecibosPorDigitar: 'RecibosPorDigitar',
            RecibosDigitados: 'RecibosDigitados',
            RevisionRecibos: 'RevisionRecibos',
            RecaudoInformacion: 'RecaudoInformacion',
            RecepcionRecaudo: 'RecepcionRecaudo',
            PedirAusenciaScreen: 'PedirAusenciaScreen',
            SolicitarReciboMenu: 'SolicitarReciboMenu',
            DescargarRecibo: 'DescargarRecibo',
            SubirRecibo: 'SubirRecibo',
            SolicitudesDenegadas: 'SolicitudesDenegadas',
          },
        },
        async getInitialURL() {
          const url = await Linking.getInitialURL();
          console.log('[DEEP LINK] getInitialURL - Linking url:', url);
          if (url != null) return url;
          const response = await Notifications.getLastNotificationResponseAsync();
          const notificationUrl = response?.notification.request.content.data?.url;
          console.log('[DEEP LINK] getInitialURL - notification url:', notificationUrl);
          if (typeof notificationUrl === 'string') return notificationUrl;
        },
        subscribe(listener) {
          // Solo el Linking (para URLs externas). Las notificaciones se manejan
          // con un listener propio en AppInitializer para mas robustez.
          const onReceiveURL = ({ url }) => {
            console.log('[DEEP LINK] Linking url recibida:', url);
            listener(url);
          };
          const eventListenerSubscription = Linking.addEventListener('url', onReceiveURL);
          return () => {
            eventListenerSubscription.remove();
          };
        },
      }}
      theme={{
        colors: {
          primary: colors.primary,
          background: colors.background,
          card: colors.card,
          text: colors.text,
          border: colors.border,
          notification: colors.primary,
        },
        dark: theme.isDark,
      }}
    >
      <Stack.Navigator
        initialRouteName="RoleSelection"
        screenOptions={{
          headerStyle: { backgroundColor: '#6C5CE7' },
          headerTintColor: '#FFFFFF',
          headerTitleStyle: { fontWeight: 'bold' },
          headerTitle: 'RAÂ²P',
        }}
      >
        <Stack.Screen name="RoleSelection" component={RoleSelection} options={{ headerShown: false }} />
        <Stack.Screen name="Login" component={Login} options={{ headerShown: false }} />
        <Stack.Screen name="MenuPrincipal" component={MenuPrincipal} options={{ title: 'RAÂ²P', headerLeft: null }} />
        
        <Stack.Screen name="Dashboard" component={DashboardScreen} options={{ title: 'ðŸ“Š Dashboard' }} />
        <Stack.Screen name="Ajustes" component={AjustesScreen} options={{ title: '⚙️ Ajustes' }} />
        <Stack.Screen name="Historial" component={HistorialScreen} options={{ title: 'Historial' }} />
        <Stack.Screen name="Notificaciones" component={NotificacionesScreen} options={{ title: 'ðŸ”” Notificaciones' }} />
        
        <Stack.Screen name="RegistroVisita" component={RegistroVisita} options={{ title: 'Registrar Visita' }} />
        <Stack.Screen name="GestionUsuarios" component={GestionUsuarios} options={{ title: 'GestiÃ³n de Usuarios' }} />
        <Stack.Screen name="GestionHorarios" component={GestionHorarios} options={{ title: 'Horarios' }} />
        <Stack.Screen name="Alertas" component={Alertas} options={{ title: 'Alertas' }} />

        <Stack.Screen name="TransferenciasMenu" component={TransferenciasMenu} options={{ title: 'Transferencias' }} />
        <Stack.Screen name="SubirTransferencia" component={SubirTransferencia} options={{ title: 'Subir Transferencia' }} />
        <Stack.Screen name="ConfirmacionTransferencias" component={ConfirmacionTransferencias} options={{ title: 'ConfirmaciÃ³n' }} />
        <Stack.Screen name="IngresoTransferencias" component={IngresoTransferencias} options={{ title: 'Ingreso Transferencias' }} />
        <Stack.Screen name="RevisionTransferencias" component={RevisionTransferencias} options={{ title: 'Revisar Transferencias' }} />
        
        {/* ðŸ†• NUEVA PANTALLA: TRANSFERENCIAS DENEGADAS */}
        <Stack.Screen name="TransferenciasDenegadas" component={TransferenciasDenegadas} options={{ title: 'âŒ Transferencias Denegadas' }} />
        <Stack.Screen name="RecibosCajaMenu" component={RecibosCajaMenu} options={{ title: 'Recibos de Caja' }} />
        <Stack.Screen name="IngresoRecibo" component={IngresoRecibo} options={{ title: 'Ingresar Recibo' }} />
        <Stack.Screen name="RecibosPorDigitar" component={RecibosPorDigitar} options={{ title: 'Recibos por Digitar' }} />
        <Stack.Screen name="RecibosDigitados" component={RecibosDigitados} options={{ title: 'Recibos Digitados' }} />
        <Stack.Screen name="RevisionRecibos" component={RevisionRecibos} options={{ title: 'Revisión de Recibos' }} />
        <Stack.Screen name="RecaudoInformacion" component={RecaudoInformacion} options={{ title: 'Recaudo Información' }} />
        <Stack.Screen name="RecepcionRecaudo" component={RecepcionRecaudo} options={{ title: 'Recepción de Recaudo' }} />
        <Stack.Screen name="RevisionResoluciones" component={RevisionResoluciones} options={{ title: 'Revisión Resoluciones' }} />

        <Stack.Screen name="ServiciosMenu" component={ServiciosMenu} options={{ title: 'Servicios' }} />
        <Stack.Screen name="TomarServicio" component={TomarServicio} options={{ title: 'Tomar Servicio' }} />
        <Stack.Screen name="EjecucionServicio" component={EjecucionServicio} options={{ title: 'EjecuciÃ³n' }} />
        <Stack.Screen name="RetroalimentacionServicio" component={RetroalimentacionServicio} options={{ title: 'RetroalimentaciÃ³n' }} />
        <Stack.Screen name="RevisionServicios" component={RevisionServicios} options={{ title: 'Revisar Servicios' }} />
        <Stack.Screen name="BuscarServicio" component={BuscarServicio} options={{ title: 'ðŸ” Buscar Servicio' }} />
        <Stack.Screen name="ServiciosGestion" component={ServiciosGestion} options={{ title: 'ðŸ“¤ Servicios GestiÃ³n' }} />
        <Stack.Screen name="RevisionGestion" component={RevisionGestion} options={{ title: 'ðŸ“Š RevisiÃ³n GestiÃ³n' }} />

        <Stack.Screen name="CajasMenu" component={CajasMenu} options={{ title: 'Cajas' }} />
        <Stack.Screen name="IngresoCaja" component={IngresoCaja} options={{ title: 'Ingreso de Caja' }} />
        <Stack.Screen name="SaldosDisponibles" component={SaldosDisponibles} options={{ title: 'Saldos' }} />
        <Stack.Screen name="DetalleSaldo" component={DetalleSaldo} options={{ title: 'Detalle Saldo' }} />
        <Stack.Screen name="EdicionCajas" component={EdicionCajas} options={{ title: 'EdiciÃ³n Cajas' }} />
        <Stack.Screen name="DepositosMenu" component={DepositosMenu} options={{ title: 'DepÃ³sitos' }} />
        <Stack.Screen name="SubirDeposito" component={SubirDeposito} options={{ title: 'Subir DepÃ³sito' }} />
        <Stack.Screen name="RevisarDepositos" component={RevisarDepositos} options={{ title: 'Revisar DepÃ³sitos' }} />
        
        {/* ðŸ†• NUEVA PANTALLA: CUADRE DE CAJA */}
<Stack.Screen name="CuadreCajas" component={CuadreCajas} options={{ headerShown: false }} />

        {/* NUEVOS: INGRESOS OFICINAS */}
        <Stack.Screen name="IngresoOficinaTola" component={IngresoOficinaTola} options={{ title: 'Ingreso Oficina Tola' }} />
        <Stack.Screen name="IngresoMensual" component={IngresoMensual} options={{ title: 'Ingreso Mensual' }} />
        <Stack.Screen name="IngresoOtrasOficinas" component={IngresoOtrasOficinas} options={{ title: 'Ingreso Otras Oficinas' }} />
        <Stack.Screen name="RevisionIngresosOficinas" component={RevisionIngresosOficinas} options={{ title: 'Revision Ingresos' }} />

        <Stack.Screen name="Reportes" component={Reportes} options={{ title: 'Reportes' }} />

        <Stack.Screen name="BodegaMenu" component={BodegaMenu} options={{ title: 'Bodegas' }} />
        <Stack.Screen name="CrearBodega" component={CrearBodega} options={{ title: 'Crear Bodega' }} />
        <Stack.Screen name="AsignarMaterial" component={AsignarMaterial} options={{ title: 'Asignar Material' }} />
        <Stack.Screen name="RevisionBodegas" component={RevisionBodegas} options={{ title: 'Revisar Bodegas' }} />

        <Stack.Screen name="MapasMenu" component={MapasMenu} options={{ title: 'Mapas' }} />
        <Stack.Screen name="MapaAnalisis" component={MapaAnalisis} options={{ title: 'Mapa AnÃ¡lisis' }} />
        <Stack.Screen name="MapaReal" component={MapaReal} options={{ title: 'Mapa Real' }} />
        <Stack.Screen name="MapaKMZ" component={MapaKMZ} options={{ title: 'KMZ' }} />

        <Stack.Screen name="MonserrathScreen" component={MonserrathScreen} options={{ title: 'Monserrath' }} />
        <Stack.Screen name="ReporteMonserrath" component={ReporteMonserrath} options={{ title: 'Reporte Monserrath' }} />
        
        <Stack.Screen name="AsistenciaScreen" component={AsistenciaScreen} options={{ title: 'Asistencia' }} />
        <Stack.Screen name="PedirAusenciaScreen" component={PedirAusenciaScreen} options={{ title: 'Pedir Ausencia' }} />
        <Stack.Screen name="GestionAusencias" component={GestionAusencias} options={{ title: 'Gestionar Ausencias' }} />
        <Stack.Screen name="ReporteAsistencia" component={ReporteAsistencia} options={{ title: 'Reporte Asistencia' }} />
        <Stack.Screen name="ReporteAusencias" component={ReporteAusencias} options={{ title: 'Reporte Ausencias' }} />

        <Stack.Screen name="UsuarioNuevoScreen" component={CrearCliente} options={{ title: 'Crear Usuario' }} />
        <Stack.Screen name="CambiarContrasena" component={CambiarContrasena} options={{ title: 'Cambiar ContraseÃ±a' }} />

        {/* DESCONEXIONES/RECONEXIONES */}
        <Stack.Screen name="DesconexionesMenu" component={DesconexionesMenu} options={{ title: 'ðŸ”Œ Desconexiones/Reconexiones' }} />
        <Stack.Screen name="RegistrarDesconexion" component={RegistrarDesconexion} options={{ title: '1ï¸âƒ£ Registrar DesconexiÃ³n' }} />
        <Stack.Screen name="RegistrarReconexion" component={RegistrarReconexion} options={{ title: '2ï¸âƒ£ Registrar ReconexiÃ³n' }} />
        <Stack.Screen name="Ejecucion" component={Ejecucion} options={{ title: '3ï¸âƒ£ EjecuciÃ³n' }} />
        <Stack.Screen name="BuscarDesRec" component={BuscarDesRec} options={{ title: '4ï¸âƒ£ Buscar Des/Rec' }} />

        {/* SOLICITAR RECIBO */}
        <Stack.Screen name="SolicitarReciboMenu" component={SolicitarReciboMenu} options={{ title: 'ðŸ“„ Solicitar Recibo' }} />
        <Stack.Screen name="SolicitarRecibo" component={SolicitarRecibo} options={{ title: 'ðŸ“ Solicitar Recibo' }} />
        <Stack.Screen name="SubirRecibo" component={SubirRecibo} options={{ title: 'ðŸ“¤ Subir Recibo' }} />
        <Stack.Screen name="DescargarRecibo" component={DescargarRecibo} options={{ title: 'ðŸ“¥ Descargar Recibo' }} />
        <Stack.Screen name="SolicitudesDenegadas" component={SolicitudesDenegadas} options={{ title: 'Solicitudes Denegadas' }} />

        {/* RECUPERACIÃ“N DE EQUIPOS */}
        <Stack.Screen name="RecuperacionMenu" component={RecuperacionMenu} options={{ title: 'ðŸ“¦ RecuperaciÃ³n de Equipos' }} />
        <Stack.Screen name="SubirOrden" component={SubirOrden} options={{ title: 'ðŸ“¤ Subir Orden' }} />
        <Stack.Screen name="EjecutarOrden" component={EjecutarOrden} options={{ title: 'âš™ï¸ Ejecutar Orden' }} />
        <Stack.Screen name="PendientesRetirar" component={PendientesRetirar} options={{ title: 'â³ Pendientes por Retirar' }} />
        <Stack.Screen name="Retirados" component={Retirados} options={{ title: 'âœ… Retirados' }} />
        <Stack.Screen name="RevisarOrdenes" component={RevisarOrdenes} options={{ title: 'ðŸ“‹ Revisar Ã“rdenes' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

// ============================================
// ðŸš€ INICIALIZADOR DE APP CON SINCRONIZACIÃ“N Y UBICACIÃ“N
// ============================================
const AppInitializer = ({ children }) => {
  const { user } = useAuth();
  const syncUnsubscribeRef = useRef(null);
  const locationWatchIdRef = useRef(null);

      
  useEffect(() => {
    // ============================================
    // DEEP LINKING DE NOTIFICACIONES PUSH
    // ============================================
    let notifResponseSub = null;

    if (Platform.OS !== 'web') {
      // 1) Al montar, verificar si la app se abrio desde una notificacion (app cerrada)
      Notifications.getLastNotificationResponseAsync().then(response => {
        if (response) {
          const data = response.notification.request.content.data || {};
          const url = data.url;
          console.log('[DEEP LINK] App abierta desde notificacion. data:', JSON.stringify(data));
          if (typeof url === 'string' && url.startsWith('/')) {
            const screenName = url.replace(/^\//, '');
            console.log('[DEEP LINK] Navegando (initial) a:', screenName);
            setTimeout(() => {
              if (navigationRef.isReady()) {
                navigationRef.navigate(screenName);
              } else {
                console.log('[DEEP LINK] navigationRef no ready en initial');
              }
            }, 1500);
          }
          Notifications.clearLastNotificationResponse();
        }
      }).catch(e => console.log('[DEEP LINK] Error getLastNotificationResponse:', e.message));

      // 2) Listener cuando el usuario TOCA una notificacion (app abierta/background)
      notifResponseSub = Notifications.addNotificationResponseReceivedListener(response => {
        const data = response.notification.request.content.data || {};
        const url = data.url;
        console.log('[DEEP LINK] Notificacion tocada. data:', JSON.stringify(data));

        if (typeof url === 'string' && url.startsWith('/')) {
          const screenName = url.replace(/^\//, '');
          console.log('[DEEP LINK] Navegando a screen:', screenName);
          const navegar = () => {
            try {
              if (navigationRef.isReady()) {
                navigationRef.navigate(screenName);
                console.log('[DEEP LINK] Navegacion exitosa a:', screenName);
              } else {
                console.log('[DEEP LINK] navigationRef no ready');
              }
            } catch (navError) {
              console.log('[DEEP LINK] Error navegando a', screenName, ':', navError.message);
            }
          };
          if (navigationRef.isReady()) {
            navegar();
          } else {
            setTimeout(navegar, 1000);
          }
        } else {
          console.log('[DEEP LINK] No hay url valida en el payload');
        }
        Notifications.clearLastNotificationResponse();
      });
    }

    const inicializarApp = async () => {
      try {
        await initDatabase();
        console.log('âœ… Base de datos local inicializada');
        
        if (user) {
          console.log('ðŸ‘¤ Usuario autenticado:', user.email);
          
          // ðŸ”„ SincronizaciÃ³n automÃ¡tica (solo en nativo)
          if (Platform.OS !== 'web') {
            console.log('ðŸ”„ Iniciando sincronizaciÃ³n automÃ¡tica...');
            syncUnsubscribeRef.current = await iniciarSincronizacionAutomatica((result) => {
              if (result.sincronizados > 0) {
                console.log(`âœ… ${result.sincronizados} elementos sincronizados`);
              }
            });
          } else {
            console.log('ðŸŒ SincronizaciÃ³n automÃ¡tica: no disponible en web');
          }
          
          // ðŸ“ Iniciar ubicaciÃ³n en tiempo real (solo en nativo)
          if (Platform.OS !== 'web') {
            console.log('ðŸ“ Iniciando ubicaciÃ³n en tiempo real...');
            locationWatchIdRef.current = await iniciarSeguimientoUbicacion();
          } else {
            console.log('ðŸŒ UbicaciÃ³n en tiempo real: no disponible en web (usar geolocation manual)');
          }
        }
      } catch (error) {
        console.error('âŒ Error al inicializar app:', error);
      }
    };
    
    inicializarApp();
    
    return () => {
      if (notifResponseSub) {
        notifResponseSub.remove();
      }
      if (syncUnsubscribeRef.current) {
        syncUnsubscribeRef.current();
      }
      if (Platform.OS !== 'web') {
        detenerSincronizacionAutomatica();
        detenerSeguimientoUbicacion();
      } else {
        console.log('ðŸŒ Limpieza de servicios web completada');
      }
    };
  }, [user]);

  return children;
};

// ============================================
// ðŸ  APP PRINCIPAL
// ============================================
export default function App() {
  useEffect(() => {
    // ðŸ“± Notificaciones (solo en nativo)
    let subscription = null;
    let responseSubscription = null;

    if (Platform.OS !== 'web') {
      const result = setupNotificationListeners();
      if (result) {
        subscription = result.subscription;
        responseSubscription = result.responseSubscription;
      }
    } else {
      console.log('ðŸŒ Notificaciones: no disponibles en web');
      if ('Notification' in window && Notification.permission === 'granted') {
        console.log('ðŸŒ Notificaciones web disponibles');
      }
    }
    
    // âœ… Verificar actualizaciones OTA al iniciar (solo en nativo)
    if (Platform.OS !== 'web') {
      checkUpdateOnStart();
    } else {
      console.log('ðŸŒ OTA updates: no disponibles en web');
    }
    
    return () => {
      if (subscription) {
        subscription?.remove();
      }
      if (responseSubscription) {
        responseSubscription?.remove();
      }
    };
  }, []);

  return (
    <AuthProvider>
      <ThemeProvider>
        <StatusBar style="auto" />
        <AppInitializer>
          <ScreenCaptureBlocker>
            <ThemedNavigation />
          </ScreenCaptureBlocker>
        </AppInitializer>
      </ThemeProvider>
    </AuthProvider>
  );
}
