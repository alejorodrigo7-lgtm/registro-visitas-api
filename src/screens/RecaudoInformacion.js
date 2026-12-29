import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert, TextInput, Modal, ScrollView } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';

const RecaudoInformacion = ({ navigation }) => {
  const [fecha, setFecha] = useState(() => {
    const now = new Date();
    const ecuadorDate = new Date(now.getTime() - 5 * 60 * 60 * 1000);
    return ecuadorDate.toISOString().split('T')[0];
  });
  const [data, setData] = useState([]);
  const [totalGeneral, setTotalGeneral] = useState(0);
  const [cantidadRecibos, setCantidadRecibos] = useState(0);
  const [loading, setLoading] = useState(false);
  const [modalTransferirVisible, setModalTransferirVisible] = useState(false);
  const [modalDepositarVisible, setModalDepositarVisible] = useState(false);
  const [itemSeleccionado, setItemSeleccionado] = useState(null);
  const [valorDeposito, setValorDeposito] = useState('');
  const [numeroDeposito, setNumeroDeposito] = useState('');
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState('');

  const bancosCuentas = [
    'Nº 4738408100 Banco Pichincha de Mary Luz Cordoba',
    'DE UNA PICHINCHA',
    'Nº 440777713 Banco Internacional de mary luz cordoba',
    'Nº 1062290134 Banco Pacifico de Mary Luz Cordoba',
    'Nº 0002883320 Banco Guayaquil de Mary Luz Córdoba',
    'Nº 12673124431 Produbanco de Isabela Cordoba',
    'Nº 10686771544 Banco Pacifico de Isabela Cordoba',
    'Nº 00027212641 Banco Guayaquil de Isabela Córdoba',
    'Nº 2213045031 Banco Pichincha de Mary Luz Cordoba',
    'WRIVERA',
  ];

  const buscar = async () => {
    if (!fecha.trim()) {
      Alert.alert('Error', 'Ingresa una fecha');
      return;
    }
    setLoading(true);
    try {
      const resp = await api.get('/recibos-caja/recaudo?fecha=' + encodeURIComponent(fecha.trim()));
      setData(resp.data.data || []);
      setTotalGeneral(resp.data.totalGeneral || 0);
      setCantidadRecibos(resp.data.cantidadRecibos || 0);
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo cargar el recaudo');
    } finally {
      setLoading(false);
    }
  };

  const abrirTransferir = (item) => {
    setItemSeleccionado(item);
    setModalTransferirVisible(true);
  };

  const abrirDepositar = (item) => {
    setItemSeleccionado(item);
    setValorDeposito(String(item.total.toFixed(2)));
    setNumeroDeposito('');
    setCuentaSeleccionada(bancosCuentas[0]);
    setModalDepositarVisible(true);
  };

  const confirmarTransferir = async () => {
    if (!itemSeleccionado) return;
    try {
      await api.post('/recibos-caja/recaudo/transferir', {
        usuarioOrigenId: itemSeleccionado._id || itemSeleccionado.nombre,
        usuarioOrigenNombre: itemSeleccionado.nombre,
        monto: itemSeleccionado.total,
        fecha,
      });
      Alert.alert('Transferencia enviada', 'Alejandro Abril debe aceptarla');
      setModalTransferirVisible(false);
      buscar();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo transferir');
    }
  };

  const confirmarDepositar = async () => {
    if (!itemSeleccionado || !numeroDeposito.trim() || !cuentaSeleccionada) {
      Alert.alert('Error', 'Completa los datos del depósito');
      return;
    }
    try {
      await api.post('/recibos-caja/recaudo/depositar', {
        usuarioOrigenId: itemSeleccionado._id || itemSeleccionado.nombre,
        usuarioOrigenNombre: itemSeleccionado.nombre,
        monto: itemSeleccionado.total,
        fecha,
        valor: parseFloat(valorDeposito) || itemSeleccionado.total,
        numeroDeposito: numeroDeposito.trim(),
        cuenta: cuentaSeleccionada,
      });
      Alert.alert('Depósito registrado', 'El depósito se guardó correctamente');
      setModalDepositarVisible(false);
      buscar();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo registrar el depósito');
    }
  };

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.nombre}>{item.nombre}</Text>
        <Text style={styles.cantidad}>{item.cantidad} recibo{item.cantidad !== 1 ? 's' : ''}</Text>
      </View>
      <Text style={styles.total}>$ {item.total.toFixed(2)}</Text>
      <View style={styles.botonesRow}>
        <TouchableOpacity style={styles.btnTransferir} onPress={() => abrirTransferir(item)}>
          <Ionicons name="swap-horizontal" size={16} color="#FFF" />
          <Text style={styles.btnTransferirText}>Transferir a Alejandro</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnDepositar} onPress={() => abrirDepositar(item)}>
          <Ionicons name="cash" size={16} color="#FFF" />
          <Text style={styles.btnTransferirText}>Depositar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Recaudo Información</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.filtrosContainer}>
        <Text style={styles.label}>Fecha (YYYY-MM-DD)</Text>
        <TextInput
          style={styles.input}
          value={fecha}
          onChangeText={setFecha}
          placeholder="2026-12-29"
          placeholderTextColor="#B2BEC3"
        />
        <TouchableOpacity style={styles.btnBuscar} onPress={buscar}>
          <Ionicons name="search" size={18} color="#FFF" />
          <Text style={styles.btnText}>Buscar</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#6C5CE7" style={{ marginTop: 50 }} />
      ) : (
        <>
          <View style={styles.resumenBox}>
            <Text style={styles.resumenLabel}>Total recaudado:</Text>
            <Text style={styles.resumenValor}>$ {totalGeneral.toFixed(2)}</Text>
            <Text style={styles.resumenCantidad}>{cantidadRecibos} recibo{cantidadRecibos !== 1 ? 's' : ''} digitado{cantidadRecibos !== 1 ? 's' : ''}</Text>
          </View>
          <FlatList
            data={data}
            keyExtractor={(item) => item.nombre}
            renderItem={renderItem}
            contentContainerStyle={{ padding: 16 }}
            ListEmptyComponent={<Text style={styles.empty}>No hay recaudo para esta fecha</Text>}
          />
        </>
      )}
      {/* MODAL TRANSFERIR */}
      <Modal visible={modalTransferirVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Transferir a Alejandro Abril</Text>
            <Text style={styles.modalText}>Monto: $ {itemSeleccionado?.total?.toFixed(2) || '0.00'}</Text>
            <Text style={styles.modalText}>De: {itemSeleccionado?.nombre || ''}</Text>
            <View style={styles.modalBotones}>
              <TouchableOpacity style={styles.btnCancelar} onPress={() => setModalTransferirVisible(false)}>
                <Text style={styles.btnCancelarText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnConfirmar} onPress={confirmarTransferir}>
                <Text style={styles.btnConfirmarText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL DEPOSITAR */}
      <Modal visible={modalDepositarVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.modalTitle}>Depositar Recaudo</Text>
            <Text style={styles.modalLabel}>Monto: $ {itemSeleccionado?.total?.toFixed(2) || '0.00'}</Text>
            <Text style={styles.modalLabel}>De: {itemSeleccionado?.nombre || ''}</Text>

            <Text style={styles.modalLabel}>Valor del depósito</Text>
            <TextInput style={styles.modalInput} value={valorDeposito} onChangeText={setValorDeposito} keyboardType="numeric" />

            <Text style={styles.modalLabel}>Número de depósito</Text>
            <TextInput style={styles.modalInput} value={numeroDeposito} onChangeText={setNumeroDeposito} placeholder="Ej: 123456" />

            <Text style={styles.modalLabel}>Cuenta</Text>
            <View style={styles.pickerContainer}>
              <Picker selectedValue={cuentaSeleccionada} onValueChange={setCuentaSeleccionada}>
                {bancosCuentas.map((c) => (
                  <Picker.Item key={c} label={c} value={c} />
                ))}
              </Picker>
            </View>

            <View style={styles.modalBotones}>
              <TouchableOpacity style={styles.btnCancelar} onPress={() => setModalDepositarVisible(false)}>
                <Text style={styles.btnCancelarText}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.btnConfirmar} onPress={confirmarDepositar}>
                <Text style={styles.btnConfirmarText}>Confirmar</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: '#6C5CE7', padding: 16,
  },
  title: { fontSize: 18, fontWeight: 'bold', color: '#FFF' },
  filtrosContainer: { backgroundColor: '#FFF', padding: 12, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' },
  label: { fontSize: 13, color: '#636E72', fontWeight: '500', marginBottom: 4 },
  input: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 10,
    fontSize: 14, backgroundColor: '#F5F6FA', marginBottom: 8,
  },
  btnBuscar: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 10, borderRadius: 8,
  },
  btnText: { color: '#FFF', fontWeight: 'bold', marginLeft: 6 },
  resumenBox: {
    backgroundColor: '#FFF', padding: 16, margin: 16, borderRadius: 10, elevation: 2,
    alignItems: 'center',
  },
  resumenLabel: { fontSize: 14, color: '#636E72' },
  resumenValor: { fontSize: 28, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  resumenCantidad: { fontSize: 12, color: '#636E72', marginTop: 4 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  nombre: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  cantidad: { fontSize: 12, color: '#636E72' },
  total: { fontSize: 18, fontWeight: 'bold', color: '#00B894' },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
  botonesRow: { flexDirection: 'row', marginTop: 10 },
  btnTransferir: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#6C5CE7', padding: 8, borderRadius: 8, marginRight: 4,
  },
  btnDepositar: {
    flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 8, borderRadius: 8, marginLeft: 4,
  },
  btnTransferirText: { color: '#FFF', fontWeight: 'bold', fontSize: 11, marginLeft: 4 },
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#FFF', borderRadius: 16, padding: 20, width: '90%', maxHeight: '80%',
  },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#2D3436', marginBottom: 12 },
  modalText: { fontSize: 14, color: '#636E72', marginBottom: 4 },
  modalLabel: { fontSize: 13, color: '#636E72', fontWeight: '500', marginTop: 10, marginBottom: 4 },
  modalInput: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 10, fontSize: 14,
  },
  pickerContainer: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, overflow: 'hidden',
  },
  modalBotones: { flexDirection: 'row', marginTop: 20 },
  btnCancelar: {
    flex: 1, backgroundColor: '#DDD', padding: 12, borderRadius: 8, marginRight: 8, alignItems: 'center',
  },
  btnCancelarText: { color: '#2D3436', fontWeight: 'bold' },
  btnConfirmar: {
    flex: 1, backgroundColor: '#00B894', padding: 12, borderRadius: 8, marginLeft: 8, alignItems: 'center',
  },
  btnConfirmarText: { color: '#FFF', fontWeight: 'bold' },
});

export default RecaudoInformacion;
