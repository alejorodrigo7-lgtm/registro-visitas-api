import React, { useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, Alert, TextInput } from 'react-native';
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

  const renderItem = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.nombre}>{item.nombre}</Text>
        <Text style={styles.cantidad}>{item.cantidad} recibo{item.cantidad !== 1 ? 's' : ''}</Text>
      </View>
      <Text style={styles.total}>$ {item.total.toFixed(2)}</Text>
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
});

export default RecaudoInformacion;
