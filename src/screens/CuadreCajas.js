import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

const CuadreCajas = ({ navigation }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [fechaSeleccionada, setFechaSeleccionada] = useState(new Date());
  const [mostrarDatePicker, setMostrarDatePicker] = useState(false);
  
  const zonas = ['TOLA', 'CHILIBULO', 'MAGDALENA'];
  
  const [cuadres, setCuadres] = useState({
    TOLA: null,
    CHILIBULO: null,
    MAGDALENA: null,
  });
  
  const [modalIngresoVisible, setModalIngresoVisible] = useState(false);
  const [zonaIngreso, setZonaIngreso] = useState('TOLA');
  const [nuevoIngreso, setNuevoIngreso] = useState({
    tipo: 'OFICINA',
    monto: '',
    concepto: '',
  });
  
  const [modalPagoVisible, setModalPagoVisible] = useState(false);
  const [zonaPago, setZonaPago] = useState('TOLA');
  const [nuevoPago, setNuevoPago] = useState({
    motivo: 'EGRESO',
    motivoEgreso: 'NOMINA',
    monto: '',
    descripcion: '',
  });

  const [imagenEgreso, setImagenEgreso] = useState(null);
  const [imagenBase64, setImagenBase64] = useState(null);

  const [resumenVisible, setResumenVisible] = useState(false);
  const [resumenData, setResumenData] = useState([]);

  const tiposIngreso = ['OFICINA', 'EFECTIVO COORDINADOR', 'OTRO'];
  const motivosEgreso = ['NOMINA', 'DEPOSITOS', 'GASTO OPERATIVO', 'SERVICIOS BASICOS', 'CARRY', 'MATERIAL', 'OTROS'];

  const formatFecha = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const formatFechaDisplay = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // ============================================
  // 📸 FUNCIONES PARA MANEJAR LA IMAGEN DEL EGRESO
  // ============================================

  const tomarFoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Error', 'Se necesita permiso para usar la cámara');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        setImagenEgreso(asset.uri);
        setImagenBase64(asset.base64);
      }
    } catch (error) {
      console.error('Error tomando foto:', error);
      Alert.alert('Error', 'No se pudo tomar la foto');
    }
  };

  const seleccionarFoto = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Error', 'Se necesita permiso para acceder a la galería');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled) {
        const asset = result.assets[0];
        setImagenEgreso(asset.uri);
        setImagenBase64(asset.base64);
      }
    } catch (error) {
      console.error('Error seleccionando foto:', error);
      Alert.alert('Error', 'No se pudo seleccionar la foto');
    }
  };

  const limpiarImagen = () => {
    setImagenEgreso(null);
    setImagenBase64(null);
  };

  const cargarCuadres = async () => {
    try {
      setLoading(true);
      const fecha = formatFecha(fechaSeleccionada);
      
      console.log(`📊 [CARGANDO] Fecha: ${fecha}`);
      console.log(`📊 [CARGANDO] Usuario: ${user?.email}`);
      
      const resultados = {};
      
      for (const zona of zonas) {
        try {
          console.log(`📊 [${zona}] Solicitando datos...`);
          const response = await api.get(`/cajas/cuadre/${zona}/${fecha}`);
          
          console.log(`📊 [${zona}] Ingresos:`, response.data.data?.ingresos?.length || 0);
          console.log(`📊 [${zona}] Pagos:`, response.data.data?.pagos?.length || 0);
          console.log(`📊 [${zona}] Saldo Inicial:`, response.data.data?.saldoInicial);
          console.log(`📊 [${zona}] Saldo Disponible:`, response.data.data?.saldoDisponible);
          
          resultados[zona] = response.data.data;
        } catch (error) {
          if (error.response?.status === 404) {
            console.log(`📊 [${zona}] No existe cuadre para esta fecha`);
            resultados[zona] = null;
          } else {
            console.error(`❌ Error cargando ${zona}:`, error);
            resultados[zona] = null;
          }
        }
      }
      
      console.log(`📊 [RESULTADO FINAL] Cuadres cargados:`, Object.keys(resultados));
      setCuadres(resultados);
    } catch (error) {
      console.error('❌ Error cargando cuadres:', error);
      Alert.alert('Error', 'No se pudieron cargar los cuadres');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const cargarResumen = async () => {
    try {
      const fecha = formatFecha(fechaSeleccionada);
      console.log(`📊 [RESUMEN] Cargando resumen para ${fecha}`);
      const response = await api.get(`/cajas/resumen/${fecha}`);
      setResumenData(response.data.data);
      setResumenVisible(true);
    } catch (error) {
      console.error('❌ Error cargando resumen:', error);
      Alert.alert('Error', 'No se pudo cargar el resumen');
    }
  };

  const agregarIngreso = async () => {
    if (!nuevoIngreso.monto || parseFloat(nuevoIngreso.monto) <= 0) {
      Alert.alert('Error', 'Ingresa un monto válido');
      return;
    }

    try {
      setLoading(true);
      const fecha = formatFecha(fechaSeleccionada);
      
      let cuadre = cuadres[zonaIngreso];
      if (!cuadre) {
        const response = await api.get(`/cajas/cuadre/${zonaIngreso}/${fecha}`);
        cuadre = response.data.data;
        setCuadres(prev => ({ ...prev, [zonaIngreso]: cuadre }));
      }
      
      const response = await api.post(`/cajas/cuadre/${cuadre._id}/ingreso`, {
        tipo: nuevoIngreso.tipo,
        monto: parseFloat(nuevoIngreso.monto),
        concepto: nuevoIngreso.concepto || '',
      });

      if (response.data.success) {
        setCuadres(prev => ({ ...prev, [zonaIngreso]: response.data.data }));
        setModalIngresoVisible(false);
        setNuevoIngreso({ tipo: 'OFICINA', monto: '', concepto: '' });
        Alert.alert('Éxito', 'Ingreso agregado correctamente');
      }
    } catch (error) {
      console.error('❌ Error agregando ingreso:', error);
      Alert.alert('Error', error.response?.data?.message || 'Error al agregar ingreso');
    } finally {
      setLoading(false);
    }
  };

  const agregarPago = async () => {
    if (!nuevoPago.monto || parseFloat(nuevoPago.monto) <= 0) {
      Alert.alert('Error', 'Ingresa un monto válido');
      return;
    }

    if (!nuevoPago.motivoEgreso) {
      Alert.alert('Error', 'Debes seleccionar un motivo de egreso');
      return;
    }

    if (!nuevoPago.descripcion || nuevoPago.descripcion.trim() === '') {
      Alert.alert('Error', 'Debes escribir una descripción para el egreso');
      return;
    }

    try {
      setLoading(true);
      const fecha = formatFecha(fechaSeleccionada);
      
      let cuadre = cuadres[zonaPago];
      if (!cuadre) {
        const response = await api.get(`/cajas/cuadre/${zonaPago}/${fecha}`);
        cuadre = response.data.data;
        setCuadres(prev => ({ ...prev, [zonaPago]: cuadre }));
      }
      
      const payload = {
        motivo: 'EGRESO',
        motivoEgreso: nuevoPago.motivoEgreso,
        monto: parseFloat(nuevoPago.monto),
        descripcion: nuevoPago.descripcion.trim(),
      };
      
      if (imagenBase64) {
        payload.imagenBase64 = imagenBase64;
      }
      
      const response = await api.post(`/cajas/cuadre/${cuadre._id}/pago`, payload);

      if (response.data.success) {
        setCuadres(prev => ({ ...prev, [zonaPago]: response.data.data }));
        setModalPagoVisible(false);
        setNuevoPago({ motivo: 'EGRESO', motivoEgreso: 'NOMINA', monto: '', descripcion: '' });
        limpiarImagen();
        Alert.alert('Éxito', 'Egreso agregado correctamente');
      }
    } catch (error) {
      console.error('❌ Error agregando egreso:', error);
      Alert.alert('Error', error.response?.data?.message || 'Error al agregar egreso');
    } finally {
      setLoading(false);
    }
  };

  const cerrarCuadre = async (zona) => {
    const cuadre = cuadres[zona];
    if (!cuadre) {
      Alert.alert('Error', 'No hay cuadre para esta zona');
      return;
    }

    if (cuadre.cerrado) {
      Alert.alert('Info', 'Este cuadre ya está cerrado');
      return;
    }

    Alert.alert(
      'Cerrar Cuadre',
      `¿Estás seguro de cerrar el cuadre de ${zona} para el día ${formatFechaDisplay(fechaSeleccionada)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await api.put(`/cajas/cuadre/${cuadre._id}/cerrar`);
              if (response.data.success) {
                setCuadres(prev => ({ ...prev, [zona]: response.data.data }));
                Alert.alert('Éxito', `Cuadre de ${zona} cerrado correctamente`);
              }
            } catch (error) {
              console.error('❌ Error cerrando cuadre:', error);
              Alert.alert('Error', error.response?.data?.message || 'Error al cerrar cuadre');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const enviarResumen = async () => {
    const fecha = formatFecha(fechaSeleccionada);
    
    Alert.alert(
      'Enviar Resumen',
      `¿Enviar resumen de caja para el día ${formatFechaDisplay(fechaSeleccionada)}?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Enviar',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await api.post('/cajas/cuadre/enviar-correo', { fecha });
              if (response.data.success) {
                Alert.alert('Éxito', 'Resumen enviado correctamente a los destinatarios');
              }
            } catch (error) {
              console.error('❌ Error enviando resumen:', error);
              Alert.alert('Error', error.response?.data?.message || 'Error al enviar resumen');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  // ============================================
  // GENERAR REPORTE PDF (sin enviar email)
  // ============================================
  // ============================================
  // CONVERTIR HTML A TEXTO PLANO (para email)
  // ============================================
  const convertirHTMLaTexto = (html) => {
    let texto = html;

    // Quitar head y styles
    texto = texto.replace(/<head[\s\S]*?<\/head>/gi, '');

    // Convertir saltos de linea
    texto = texto.replace(/<br\s*\/?>/gi, '\n');
    texto = texto.replace(/<\/p>/gi, '\n');
    texto = texto.replace(/<\/tr>/gi, '\n');
    texto = texto.replace(/<\/h[1-6]>/gi, '\n');
    texto = texto.replace(/<\/li>/gi, '\n');

    // Separador entre celdas
    texto = texto.replace(/<\/td>/gi, ' | ');

    // Quitar todos los tags HTML
    texto = texto.replace(/<[^>]+>/g, '');

    // Reemplazar entidades HTML
    texto = texto.replace(/&nbsp;/g, ' ');
    texto = texto.replace(/&amp;/g, '&');
    texto = texto.replace(/&lt;/g, '<');
    texto = texto.replace(/&gt;/g, '>');
    texto = texto.replace(/&quot;/g, '"');

    // Limpiar espacios y lineas
    texto = texto.replace(/[ \t]+/g, ' ');
    texto = texto.replace(/\n{3,}/g, '\n\n');
    texto = texto.trim();

    return texto;
  };

  const generarReportePDF = async () => {
    const fecha = formatFecha(fechaSeleccionada);

    try {
      setLoading(true);

      // 1. Pedir el HTML al backend
      const response = await api.post('/cajas/cuadre/resumen-html', { fecha });

      if (!response.data.success) {
        Alert.alert('Error', response.data.message);
        return;
      }

      const { html } = response.data.data;

      // 2. Convertir HTML a PDF
      const { uri } = await Print.printToFileAsync({
        html: html,
        base64: false,
      });

      console.log('PDF generado en:', uri);

      // 3. Compartir el PDF
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Resumen de Caja - ' + fecha,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert(
          'PDF generado',
          'El reporte se guardo en: ' + uri + '\n\nPodes compartirlo manualmente.'
        );
      }
    } catch (error) {
      console.error('Error generando reporte PDF:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || error.message || 'No se pudo generar el reporte'
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // ABRIR APP DE CORREO CON HTML DEL REPORTE
  // ============================================
  const abrirCorreoConReporte = async () => {
    const fecha = formatFecha(fechaSeleccionada);

    try {
      setLoading(true);

      // 1. Pedir el HTML al backend
      const response = await api.post('/cajas/cuadre/resumen-html', { fecha });

      if (!response.data.success) {
        Alert.alert('Error', response.data.message);
        return;
      }

      // 2. Convertir HTML a texto plano formateado
      const html = response.data.data.html;
      const textoPlano = convertirHTMLaTexto(html);

      // 3. Construir el cuerpo del correo
      const asunto = encodeURIComponent('Resumen de Caja - ' + fecha);
      const cuerpo = encodeURIComponent(textoPlano);

      // 4. Abrir la app de correo nativa
      const url = 'mailto:alejorodrigo7@gmail.com?cc=cordobaisabelag@gmail.com,isabellacordobag@hotmail.com&subject=' + asunto + '&body=' + cuerpo;

      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert('Error', 'No hay app de correo configurada en este dispositivo');
        return;
      }

      await Linking.openURL(url);
      console.log('App de correo abierta');
    } catch (error) {
      console.error('Error abriendo correo:', error);
      Alert.alert('Error', error.message || 'No se pudo abrir la app de correo');
    } finally {
      setLoading(false);
    }
  };

  const cambiarFecha = (event, selectedDate) => {
    setMostrarDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setFechaSeleccionada(selectedDate);
      // El useEffect de abajo detecta el cambio y recarga
    }
  };

  useEffect(() => {
    cargarCuadres();
  }, [fechaSeleccionada]);

  const onRefresh = () => {
    setRefreshing(true);
    cargarCuadres();
  };

  const renderZonaCard = (zona) => {
    const cuadre = cuadres[zona];
    
    const totalIngresos = cuadre?.ingresos?.reduce((sum, i) => sum + i.monto, 0) || 0;
    const totalPagos = cuadre?.pagos?.reduce((sum, p) => sum + p.monto, 0) || 0;
    const saldoDisponible = cuadre?.saldoDisponible || 0;
    const saldoInicial = cuadre?.saldoInicial || 0;
    
    const coloresZona = {
      TOLA: { bg: '#E8F0FE', border: '#4A90D9' },
      CHILIBULO: { bg: '#E8F5E9', border: '#43A047' },
      MAGDALENA: { bg: '#FFF3E0', border: '#FF9800' },
    };

    return (
      <View key={zona} style={[styles.zonaCard, { borderLeftColor: coloresZona[zona]?.border || '#6C5CE7' }]}>
        <View style={styles.zonaCardHeader}>
          <Text style={styles.zonaCardTitle}>📍 {zona}</Text>
          {cuadre?.cerrado ? (
            <View style={styles.estadoCerrado}>
              <Text style={styles.estadoCerradoText}>✅ CERRADO</Text>
            </View>
          ) : (
            <View style={styles.estadoAbierto}>
              <Text style={styles.estadoAbiertoText}>🔓 ABIERTO</Text>
            </View>
          )}
        </View>

        {cuadre ? (
          <>
            <View style={styles.saldoContainer}>
              <View style={styles.saldoItem}>
                <Text style={styles.saldoLabel}>Saldo Inicial</Text>
                <Text style={styles.saldoValor}>${(saldoInicial ?? 0).toFixed(2)}</Text>
              </View>
              <View style={styles.saldoItem}>
                <Text style={styles.saldoLabel}>Saldo Disponible</Text>
                <Text style={[styles.saldoValor, styles.saldoDisponible]}>
                  ${(saldoDisponible ?? 0).toFixed(2)}
                </Text>
              </View>
            </View>

            <View style={styles.resumenMovimientos}>
              <Text style={styles.resumenMovimientosText}>
                📥 Ingresos: <Text style={styles.montoVerde}>+${(totalIngresos ?? 0).toFixed(2)}</Text>
              </Text>
              <Text style={styles.resumenMovimientosText}>
                📤 Egresos: <Text style={styles.montoRojo}>-${(totalPagos ?? 0).toFixed(2)}</Text>
              </Text>
            </View>

            <View style={styles.botonesZona}>
              <TouchableOpacity
                style={[styles.btnZona, styles.btnIngresoZona]}
                onPress={() => {
                  setZonaIngreso(zona);
                  setModalIngresoVisible(true);
                }}
                disabled={cuadre?.cerrado}
              >
                <Text style={styles.btnZonaText}>📥 Ingreso</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnZona, styles.btnPagoZona]}
                onPress={() => {
                  setZonaPago(zona);
                  setModalPagoVisible(true);
                }}
                disabled={cuadre?.cerrado}
              >
                <Text style={styles.btnZonaText}>📤 Egreso</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btnZona, styles.btnCerrarZona]}
                onPress={() => cerrarCuadre(zona)}
                disabled={cuadre?.cerrado}
              >
                <Text style={styles.btnZonaText}>🔒 Cerrar</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.ultimosMovimientos}>
              <Text style={styles.ultimosMovimientosTitle}>Últimos movimientos</Text>
              {cuadre.ingresos?.slice(-2).map((item, index) => (
                <Text key={`i-${index}`} style={styles.movimientoText}>
                  📥 +${(item.monto ?? 0).toFixed(2)} - {item.tipo} {item.concepto ? `(${item.concepto})` : ''}
                </Text>
              ))}
              {cuadre.pagos?.slice(-2).map((item, index) => (
                <Text key={`p-${index}`} style={styles.movimientoText}>
                  📤 -${(item.monto ?? 0).toFixed(2)} - {item.descripcion || 'Sin descripción'}
                  {item.imagen ? ' 📸' : ''}
                </Text>
              ))}
              {(!cuadre.ingresos || cuadre.ingresos.length === 0) && (!cuadre.pagos || cuadre.pagos.length === 0) && (
                <Text style={styles.sinMovimientos}>Sin movimientos</Text>
              )}
            </View>
          </>
        ) : (
          <Text style={styles.sinDatos}>No hay datos para esta zona</Text>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6C5CE7" />
        <Text style={styles.loadingText}>Cargando cuadres...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>📊 Cuadre de Caja</Text>
        </View>
        <TouchableOpacity onPress={() => setMostrarDatePicker(true)} style={styles.headerFecha}>
          <Text style={styles.headerFechaText}>{formatFechaDisplay(fechaSeleccionada)}</Text>
          <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {mostrarDatePicker && (
        <DateTimePicker
          value={fechaSeleccionada}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={cambiarFecha}
        />
      )}

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {zonas.map((zona) => renderZonaCard(zona))}

        <View style={styles.accionesGlobales}>
          <TouchableOpacity
            style={[styles.btnGlobal, styles.btnResumen]}
            onPress={cargarResumen}
          >
            <Ionicons name="document-text" size={20} color="#FFFFFF" />
            <Text style={styles.btnGlobalText}>📋 Ver Resumen</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnGlobal, styles.btnGenerarPDF]}
            onPress={generarReportePDF}
            disabled={loading}
          >
            <Ionicons name="document-text" size={20} color="#FFFFFF" />
            <Text style={styles.btnGlobalText}>Generar Reporte PDF</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnGlobal, styles.btnAbrirCorreo]}
            onPress={abrirCorreoConReporte}
            disabled={loading}
          >
            <Ionicons name="mail-outline" size={20} color="#FFFFFF" />
            <Text style={styles.btnGlobalText}>Abrir en App de Correo</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.btnGlobal, styles.btnEnviar]}
            onPress={enviarResumen}
          >
            <Ionicons name="mail" size={20} color="#FFFFFF" />
            <Text style={styles.btnGlobalText}>📧 Enviar Resumen</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Modal de ingreso */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalIngresoVisible}
        onRequestClose={() => setModalIngresoVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>📥 Agregar Ingreso - {zonaIngreso}</Text>

            <Text style={styles.modalLabel}>Tipo de Ingreso</Text>
            <View style={styles.pickerContainer}>
              {tiposIngreso.map((tipo) => (
                <TouchableOpacity
                  key={tipo}
                  style={[
                    styles.pickerOption,
                    nuevoIngreso.tipo === tipo && styles.pickerOptionSelected,
                  ]}
                  onPress={() => setNuevoIngreso({ ...nuevoIngreso, tipo })}
                >
                  <Text style={[
                    styles.pickerOptionText,
                    nuevoIngreso.tipo === tipo && styles.pickerOptionTextSelected,
                  ]}>{tipo}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Monto ($)</Text>
            <TextInput
              style={styles.modalInput}
              value={nuevoIngreso.monto}
              onChangeText={(text) => setNuevoIngreso({ ...nuevoIngreso, monto: text })}
              placeholder="0.00"
              keyboardType="numeric"
            />

            <Text style={styles.modalLabel}>Concepto (opcional)</Text>
            <TextInput
              style={styles.modalInput}
              value={nuevoIngreso.concepto}
              onChangeText={(text) => setNuevoIngreso({ ...nuevoIngreso, concepto: text })}
              placeholder="Descripción del ingreso"
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalIngresoVisible(false);
                  setNuevoIngreso({ tipo: 'OFICINA', monto: '', concepto: '' });
                }}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={agregarIngreso}
              >
                <Text style={styles.modalButtonText}>Agregar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal de egreso CON FOTO */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalPagoVisible}
        onRequestClose={() => {
          setModalPagoVisible(false);
          limpiarImagen();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
          <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
            <Text style={styles.modalTitle}>📤 Agregar Egreso - {zonaPago}</Text>

            <Text style={styles.modalLabel}>Motivo de egreso *</Text>
            <View style={styles.motivosGrid}>
              {motivosEgreso.map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.motivoChip,
                    nuevoPago.motivoEgreso === m && styles.motivoChipActive,
                  ]}
                  onPress={() => setNuevoPago({ ...nuevoPago, motivoEgreso: m })}
                >
                  <Text
                    style={[
                      styles.motivoChipText,
                      nuevoPago.motivoEgreso === m && styles.motivoChipTextActive,
                    ]}
                  >
                    {m}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.modalLabel}>Monto ($)</Text>
            <TextInput
              style={styles.modalInput}
              value={nuevoPago.monto}
              onChangeText={(text) => setNuevoPago({ ...nuevoPago, monto: text })}
              placeholder="0.00"
              keyboardType="numeric"
            />

            <Text style={styles.modalLabel}>Descripción / Nota *</Text>
            <TextInput
              style={[styles.modalInput, styles.textArea]}
              value={nuevoPago.descripcion}
              onChangeText={(text) => setNuevoPago({ ...nuevoPago, descripcion: text })}
              placeholder="Escribe el motivo del egreso..."
              multiline
              numberOfLines={3}
            />

            <Text style={styles.modalLabel}>📸 Foto del comprobante (opcional)</Text>
            <View style={styles.fotoContainer}>
              {imagenEgreso ? (
                <View style={styles.fotoPreviewContainer}>
                  <Image 
                    source={{ uri: imagenEgreso }} 
                    style={styles.fotoPreview} 
                    resizeMode="cover"
                  />
                  <TouchableOpacity 
                    style={styles.btnEliminarFoto}
                    onPress={limpiarImagen}
                  >
                    <Ionicons name="close-circle" size={28} color="#FF6B6B" />
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.fotoBotonesContainer}>
                  <TouchableOpacity
                    style={[styles.btnFoto, styles.btnTomarFoto]}
                    onPress={tomarFoto}
                  >
                    <Ionicons name="camera" size={24} color="#FFFFFF" />
                    <Text style={styles.btnFotoText}>Tomar Foto</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[styles.btnFoto, styles.btnSeleccionarFoto]}
                    onPress={seleccionarFoto}
                  >
                    <Ionicons name="images" size={24} color="#FFFFFF" />
                    <Text style={styles.btnFotoText}>Galería</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setModalPagoVisible(false);
                  setNuevoPago({ motivo: 'EGRESO', motivoEgreso: 'NOMINA', monto: '', descripcion: '' });
                  limpiarImagen();
                }}
              >
                <Text style={styles.modalButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonConfirm]}
                onPress={agregarPago}
              >
                <Text style={styles.modalButtonText}>Agregar</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de resumen */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={resumenVisible}
        onRequestClose={() => setResumenVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>📋 Resumen del Día</Text>
              <TouchableOpacity onPress={() => setResumenVisible(false)}>
                <Ionicons name="close" size={24} color="#2D3436" />
              </TouchableOpacity>
            </View>

            <ScrollView>
              {resumenData.map((item) => (
                <View key={item.zona} style={styles.resumenItemCard}>
                  <Text style={styles.resumenItemTitle}>📍 {item.zona}</Text>
                  <Text style={styles.resumenItemText}>
                    Saldo Inicial: ${item.saldoInicial?.toFixed(2) || '0.00'}
                  </Text>
                  <Text style={styles.resumenItemText}>
                    Ingresos: <Text style={styles.montoVerde}>+${item.totalIngresos?.toFixed(2) || '0.00'}</Text>
                  </Text>
                  <Text style={styles.resumenItemText}>
                    Egresos: <Text style={styles.montoRojo}>-${item.totalPagos?.toFixed(2) || '0.00'}</Text>
                  </Text>
                  <Text style={[styles.resumenItemText, styles.resumenItemTotal]}>
                    Saldo Disponible: ${item.saldoDisponible?.toFixed(2) || '0.00'}
                  </Text>
                  <Text style={styles.resumenItemEstado}>
                    {item.cerrado ? '✅ CERRADO' : '🔓 ABIERTO'}
                  </Text>
                </View>
              ))}
            </ScrollView>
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
  },
  loadingText: {
    marginTop: 10,
    color: '#636E72',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 40,
    backgroundColor: '#6C5CE7',
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 12,
  },
  headerFecha: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  headerFechaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  zonaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  zonaCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  zonaCardTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D3436',
  },
  estadoCerrado: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  estadoCerradoText: {
    color: '#43A047',
    fontSize: 12,
    fontWeight: 'bold',
  },
  estadoAbierto: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  estadoAbiertoText: {
    color: '#FF9800',
    fontSize: 12,
    fontWeight: 'bold',
  },
  saldoContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  saldoItem: {
    flex: 1,
  },
  saldoLabel: {
    fontSize: 12,
    color: '#636E72',
  },
  saldoValor: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2D3436',
  },
  saldoDisponible: {
    color: '#6C5CE7',
    fontSize: 20,
  },
  resumenMovimientos: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  resumenMovimientosText: {
    fontSize: 14,
    color: '#2D3436',
  },
  montoVerde: {
    color: '#00B894',
    fontWeight: 'bold',
  },
  montoRojo: {
    color: '#FF6B6B',
    fontWeight: 'bold',
  },
  botonesZona: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  btnZona: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  btnIngresoZona: {
    backgroundColor: '#00B894',
  },
  btnPagoZona: {
    backgroundColor: '#FF6B6B',
  },
  btnCerrarZona: {
    backgroundColor: '#6C5CE7',
  },
  btnZonaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  ultimosMovimientos: {
    backgroundColor: '#F8F9FA',
    padding: 10,
    borderRadius: 8,
  },
  ultimosMovimientosTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#636E72',
    marginBottom: 4,
  },
  movimientoText: {
    fontSize: 12,
    color: '#2D3436',
    marginVertical: 1,
  },
  sinMovimientos: {
    fontSize: 12,
    color: '#B2BEC3',
    textAlign: 'center',
    marginTop: 4,
  },
  sinDatos: {
    textAlign: 'center',
    color: '#B2BEC3',
    fontStyle: 'italic',
    marginVertical: 12,
  },
  accionesGlobales: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    marginBottom: 30,
  },
  btnGlobal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  btnResumen: {
    backgroundColor: '#6C5CE7',
  },
  btnGenerarPDF: {
    backgroundColor: '#00B894',
  },
  btnAbrirCorreo: {
    backgroundColor: '#0984E3',
  },
  btnEnviar: {
    backgroundColor: '#0984E3',
  },
  btnGlobalText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '90%',
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#2D3436',
  },
  modalLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#2D3436',
    marginBottom: 6,
    marginTop: 10,
  },
  modalInput: {
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    borderWidth: 1,
    borderColor: '#DFE6E9',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  motivoDisplay: {
    backgroundColor: '#E8F0FE',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#6C5CE7',
    marginBottom: 10,
  },
  motivoDisplayText: {
    fontSize: 16,
    color: '#6C5CE7',
    fontWeight: '600',
    textAlign: 'center',
  },
  motivosGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 10,
  },
  motivoChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#6C5CE7',
    backgroundColor: '#fff',
    marginRight: 6,
    marginBottom: 6,
  },
  motivoChipActive: {
    backgroundColor: '#6C5CE7',
  },
  motivoChipText: {
    fontSize: 12,
    color: '#6C5CE7',
    fontWeight: '600',
  },
  motivoChipTextActive: {
    color: '#fff',
  },
  pickerContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pickerOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F0F0F0',
  },
  pickerOptionSelected: {
    backgroundColor: '#6C5CE7',
  },
  pickerOptionText: {
    fontSize: 14,
    color: '#2D3436',
  },
  pickerOptionTextSelected: {
    color: '#FFFFFF',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
    gap: 10,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: '#DFE6E9',
  },
  modalButtonConfirm: {
    backgroundColor: '#6C5CE7',
  },
  modalButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  resumenItemCard: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  resumenItemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2D3436',
    marginBottom: 4,
  },
  resumenItemText: {
    fontSize: 14,
    color: '#636E72',
    marginVertical: 2,
  },
  resumenItemTotal: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#6C5CE7',
    marginTop: 4,
  },
  resumenItemEstado: {
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'right',
    marginTop: 4,
  },
  fotoContainer: {
    marginVertical: 8,
  },
  fotoBotonesContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  btnFoto: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 10,
    gap: 8,
  },
  btnTomarFoto: {
    backgroundColor: '#6C5CE7',
  },
  btnSeleccionarFoto: {
    backgroundColor: '#0984E3',
  },
  btnFotoText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  fotoPreviewContainer: {
    position: 'relative',
    alignItems: 'center',
  },
  fotoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DFE6E9',
  },
  btnEliminarFoto: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
  },
});

export default CuadreCajas;