import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, SafeAreaView,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const IngresoRecibo = ({ navigation }) => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [siguienteRC, setSiguienteRC] = useState('');
  const [cliente, setCliente] = useState({ nombre: '', cedula: '', direccion: '' });
  const [productos, setProductos] = useState([{ producto: '', valor: '' }]);
  const [formaPago, setFormaPago] = useState('EFECTIVO COBRADOR');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);

  const subtotal = productos.reduce((acc, p) => acc + (parseFloat(p.valor) || 0), 0);
  const total = subtotal;

  useEffect(() => {
    cargarSiguienteNumero();
  }, []);

  const cargarSiguienteNumero = async () => {
    try {
      const resp = await api.get('/recibos-caja/siguiente-numero');
      setSiguienteRC(String(resp.data.siguiente));
    } catch (e) {
      console.log('Error siguiente numero:', e.message);
      setSiguienteRC('1339396');
    }
  };

  const agregarProducto = () => {
    setProductos([...productos, { producto: '', valor: '' }]);
  };

  const actualizarProducto = (index, campo, valor) => {
    const nuevos = [...productos];
    nuevos[index][campo] = valor;
    setProductos(nuevos);
  };

  const eliminarProducto = (index) => {
    if (productos.length <= 1) return;
    setProductos(productos.filter((_, i) => i !== index));
  };

  const guardarRecibo = async () => {
    if (!cliente.nombre || !cliente.cedula) {
      Alert.alert('Error', 'Cliente y cédula son obligatorios');
      return;
    }
    if (productos.some(p => !p.producto || !p.valor)) {
      Alert.alert('Error', 'Todos los productos deben tener nombre y valor');
      return;
    }
    setLoading(true);
    try {
      await api.post('/recibos-caja', {
        numeroRC: Number(siguienteRC),
        clienteNombre: cliente.nombre,
        clienteCedula: cliente.cedula,
        clienteDireccion: cliente.direccion,
        fecha,
        productos: productos.map(p => ({ producto: p.producto, valor: parseFloat(p.valor) })),
        subtotal,
        total,
        formaPago,
      });
      Alert.alert('Recibo guardado', 'El recibo quedó en estado POR DIGITAR');
      navigation.goBack();
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'No se pudo guardar');
    } finally {
      setLoading(false);
    }
  };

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
        <Text style={styles.title}>Ingresar Recibo</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>RC Coordinador Nro.</Text>
        <TextInput style={styles.input} value={siguienteRC} editable={false} />

        <Text style={styles.label}>Fecha</Text>
        <TextInput style={styles.input} value={fecha} onChangeText={setFecha} placeholder="YYYY-MM-DD" />

        <Text style={styles.label}>Cliente</Text>
        <TextInput style={styles.input} value={cliente.nombre} onChangeText={(t) => setCliente({ ...cliente, nombre: t })} placeholder="Nombre del cliente" />

        <Text style={styles.label}>Cédula</Text>
        <TextInput style={styles.input} value={cliente.cedula} onChangeText={(t) => setCliente({ ...cliente, cedula: t })} placeholder="Cédula" />

        <Text style={styles.label}>Dirección</Text>
        <TextInput style={styles.input} value={cliente.direccion} onChangeText={(t) => setCliente({ ...cliente, direccion: t })} placeholder="Dirección" />

        <Text style={styles.sectionTitle}>Productos</Text>
        {productos.map((p, index) => (
          <View key={index} style={styles.productoRow}>
            <TextInput
              style={[styles.input, { flex: 2, marginRight: 8 }]}
              value={p.producto}
              onChangeText={(t) => actualizarProducto(index, 'producto', t)}
              placeholder="Producto"
            />
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={p.valor}
              onChangeText={(t) => actualizarProducto(index, 'valor', t)}
              placeholder="Valor"
              keyboardType="numeric"
            />
            {productos.length > 1 && (
              <TouchableOpacity onPress={() => eliminarProducto(index)} style={styles.deleteBtn}>
                <Ionicons name="close-circle" size={24} color="#E17055" />
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity style={styles.addBtn} onPress={agregarProducto}>
          <Ionicons name="add-circle-outline" size={20} color="#6C5CE7" />
          <Text style={styles.addBtnText}>Agregar producto</Text>
        </TouchableOpacity>

        <Text style={styles.label}>Forma de pago</Text>
        <TextInput style={styles.input} value={formaPago} onChangeText={setFormaPago} placeholder="EFECTIVO COBRADOR" />

        <View style={styles.totalesBox}>
          <Text style={styles.totalLabel}>Subtotal:</Text>
          <Text style={styles.totalValue}>$ {subtotal.toFixed(2)}</Text>
          <Text style={styles.totalLabel}>Total a Pagar:</Text>
          <Text style={styles.totalValue}>$ {total.toFixed(2)}</Text>
        </View>

        <TouchableOpacity style={styles.guardarBtn} onPress={guardarRecibo} disabled={loading}>
          <Ionicons name="save-outline" size={20} color="#FFF" />
          <Text style={styles.guardarBtnText}>Guardar Recibo</Text>
        </TouchableOpacity>
      </ScrollView>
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
  content: { padding: 16, paddingBottom: 40 },
  label: { fontSize: 13, color: '#636E72', marginTop: 10, fontWeight: '500' },
  input: {
    borderWidth: 1, borderColor: '#DDD', borderRadius: 8, padding: 10,
    marginTop: 4, fontSize: 14, backgroundColor: '#FFF',
  },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#2D3436', marginTop: 20, marginBottom: 8 },
  productoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  deleteBtn: { marginLeft: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  addBtnText: { color: '#6C5CE7', fontWeight: 'bold', marginLeft: 6 },
  totalesBox: {
    backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginTop: 20,
  },
  totalLabel: { fontSize: 14, color: '#636E72', marginTop: 6 },
  totalValue: { fontSize: 18, fontWeight: 'bold', color: '#00B894' },
  guardarBtn: {
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    backgroundColor: '#00B894', padding: 14, borderRadius: 10, marginTop: 20,
  },
  guardarBtnText: { color: '#FFF', fontWeight: 'bold', marginLeft: 8, fontSize: 16 },
});

export default IngresoRecibo;
