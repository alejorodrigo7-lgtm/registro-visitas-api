import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../services/api';

const RecepcionRecaudo = ({ navigation }) => {
  const [recibidos, setRecibidos] = useState([]);
  const [pendientes, setPendientes] = useState([]);
  const [fecha, setFecha] = useState('');
  const [totalGeneral, setTotalGeneral] = useState(0);
  const [loading, setLoading] = useState(true);

  const cargarTodo = async () => {
    setLoading(true);
    try {
      const params = fecha.trim() ? '?fecha=' + encodeURIComponent(fecha.trim()) : '';
      const [respRec, respPend] = await Promise.all([
        api.get('/recibos-caja/recaudo/recepcion' + params),
        api.get('/recibos-caja/recaudo/transferencias-pendientes'),
      ]);
      setRecibidos(respRec.data.data || []);
      setTotalGeneral(respRec.data.totalGeneral || 0);
      setPendientes(respPend.data.data || []);
    } catch (e) {
      Alert.alert('Error', 'No se pudo cargar la recepción');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarTodo();
    const unsub = navigation.addListener('focus', cargarTodo);
    return unsub;
  }, [navigation]);

  const aceptar = async (t) => {
    try {
      await api.put('/recibos-caja/recaudo/transferencias/' + t._id + '/aceptar');
      Alert.alert('Aceptada', 'Transferencia aceptada');
      cargarTodo();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo aceptar');
    }
  };

  const rechazar = async (t) => {
    try {
      await api.put('/recibos-caja/recaudo/transferencias/' + t._id + '/rechazar');
      Alert.alert('Rechazada', 'Transferencia rechazada');
      cargarTodo();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo rechazar');
    }
  };

  const renderPendiente = ({ item }) => (
    <View style={[styles.card, { borderLeftWidth: 4, borderLeftColor: '#FDCB6E' }]}>
      <Text style={styles.nombre}>{item.usuarioOrigenNombre}</Text>
      <Text style={styles.monto}>$ {item.monto.toFixed(2)}</Text>
      <Text style={styles.fecha}>Fecha: {item.fecha ? new Date(item.fecha).toLocaleDateString('es-ES') : ''}</Text>
      <View style={styles.botonesRow}>
        <TouchableOpacity style={styles.btnAceptar} onPress={() => aceptar(item)}>
          <Text style={styles.btnText}>Aceptar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btnRechazar} onPress={() => rechazar(item)}>
          <Text style={styles.btnText}>Rechazar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderRecibido = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.nombre}>{item.usuarioOrigenNombre}</Text>
        <View style={[styles.tipoBadge, { backgroundColor: item.tipo === 'DEPOSITO' ? '#00B894' : '#6C5CE7' }]}>
          <Text style={styles.tipoBadgeText}>{item.tipo}</Text>
        </View>
      </View>
      <Text style={styles.monto}>$ {item.monto.toFixed(2)}</Text>
      {item.tipo === 'DEPOSITO' && item.datosDeposito && (
        <Text style={styles.detalle}>Depósito #{item.datosDeposito.numeroDeposito} - {item.datosDeposito.cuenta}</Text>
      )}
      {item.tipo === 'TRANSFERENCIA' && (
        <Text style={styles.detalle}>Aceptado por: {item.usuarioDestinoNombre}</Text>
      )}
      <Text style={styles.fecha}>Fecha: {item.fecha ? new Date(item.fecha).toLocaleDateString('es-ES') : ''}</Text>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="#6C5CE7" style={{ marginTop: 50 }} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Recepción de Recaudo</Text>
        <TouchableOpacity onPress={cargarTodo}>
          <Ionicons name="refresh" size={24} color="#FFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.filtrosContainer}>
        <TextInput
          style={styles.input}
          value={fecha}
          onChangeText={setFecha}
          placeholder="Filtrar por fecha (YYYY-MM-DD)"
          placeholderTextColor="#B2BEC3"
        />
        <TouchableOpacity style={styles.btnBuscar} onPress={cargarTodo}>
          <Ionicons name="search" size={18} color="#FFF" />
          <Text style={styles.btnText}>Buscar</Text>
        </TouchableOpacity>
      </View>

      {pendientes.length > 0 && (
        <>
          <Text style={styles.seccion}>Transferencias pendientes de aceptar</Text>
          <FlatList
            data={pendientes}
            keyExtractor={(item) => item._id}
            renderItem={renderPendiente}
            contentContainerStyle={{ paddingHorizontal: 16 }}
          />
        </>
      )}

      <Text style={styles.seccion}>Recaudos recibidos</Text>
      <View style={styles.resumenBox}>
        <Text style={styles.resumenLabel}>Total recibido:</Text>
        <Text style={styles.resumenValor}>$ {totalGeneral.toFixed(2)}</Text>
      </View>
      <FlatList
        data={recibidos}
        keyExtractor={(item) => item._id}
        renderItem={renderRecibido}
        contentContainerStyle={{ padding: 16 }}
        ListEmptyComponent={<Text style={styles.empty}>No hay recaudos recibidos</Text>}
      />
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
  input: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 10,
    fontSize: 14, backgroundColor: '#F5F6FA', marginBottom: 8,
  },
  btnBuscar: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 10, borderRadius: 8,
  },
  btnText: { color: '#FFF', fontWeight: 'bold', marginLeft: 6 },
  seccion: { fontSize: 16, fontWeight: 'bold', color: '#2D3436', margin: 16, marginBottom: 8 },
  card: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 10, elevation: 2 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  nombre: { fontSize: 15, fontWeight: 'bold', color: '#2D3436' },
  monto: { fontSize: 20, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  detalle: { fontSize: 12, color: '#636E72', marginTop: 4 },
  fecha: { fontSize: 12, color: '#636E72', marginTop: 2 },
  tipoBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  tipoBadgeText: { fontSize: 11, fontWeight: 'bold', color: '#FFF' },
  botonesRow: { flexDirection: 'row', marginTop: 10 },
  btnAceptar: {
    flex: 1, backgroundColor: '#00B894', padding: 10, borderRadius: 8,
    marginRight: 4, alignItems: 'center',
  },
  btnRechazar: {
    flex: 1, backgroundColor: '#E17055', padding: 10, borderRadius: 8,
    marginLeft: 4, alignItems: 'center',
  },
  btnText: { color: '#FFF', fontWeight: 'bold' },
  resumenBox: {
    backgroundColor: '#FFF', padding: 16, margin: 16, borderRadius: 10, elevation: 2,
    alignItems: 'center',
  },
  resumenLabel: { fontSize: 14, color: '#636E72' },
  resumenValor: { fontSize: 28, fontWeight: 'bold', color: '#00B894', marginTop: 4 },
  empty: { textAlign: 'center', color: '#B2BEC3', marginTop: 50, fontSize: 15 },
});

export default RecepcionRecaudo;
