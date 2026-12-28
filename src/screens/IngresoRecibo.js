import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, SafeAreaView,
  ScrollView, Alert, ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Picker } from '@react-native-picker/picker';
import api from '../services/api';
import { generarPDFRecibo, compartirPDF } from '../services/reciboCajaPDF';

const IngresoRecibo = ({ navigation }) => {
  const [loading, setLoading] = useState(false);
  const [siguienteRC, setSiguienteRC] = useState('');
  const [fecha] = useState(new Date().toISOString().split('T')[0]);
  const [cedula, setCedula] = useState('');
  const [cliente, setCliente] = useState({ nombre: '', direccion: '' });
  const [productos, setProductos] = useState([{ tipo: 'INTERNET', codigo: '', valor: '' }]);
  const [formaPago, setFormaPago] = useState('EFECTIVO COBRADOR');
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [resultadosCliente, setResultadosCliente] = useState([]);
  const [buscandoCliente, setBuscandoCliente] = useState(false);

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

  const buscarCliente = async (texto) => {
    setBusquedaCliente(texto);
    if (!texto || texto.trim().length < 2) {
      setResultadosCliente([]);
      return;
    }
    setBuscandoCliente(true);
    try {
      const resp = await api.get('/recibos-impresion/buscar-cliente?q=' + encodeURIComponent(texto.trim()));
      setResultadosCliente(resp.data.data || []);
    } catch (e) {
      console.log('Error buscando cliente:', e.message);
      setResultadosCliente([]);
    } finally {
      setBuscandoCliente(false);
    }
  };

  const seleccionarCliente = (c) => {
    setCliente({
      nombre: c.nombre || '',
      direccion: c.direccion || '',
    });
    setResultadosCliente([]);
    setBusquedaCliente('');
  };

  const agregarProducto = () => {
    setProductos([...productos, { tipo: 'INTERNET', codigo: '', valor: '' }]);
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
    if (!cedula || !cedula.trim()) {
      Alert.alert('Error', 'La cédula es obligatoria');
      return;
    }
    if (!cliente.nombre || !cliente.nombre.trim()) {
      Alert.alert('Error', 'El nombre del cliente es obligatorio');
      return;
    }
    if (!cliente.direccion || !cliente.direccion.trim()) {
      Alert.alert('Error', 'La dirección es obligatoria');
      return;
    }
    if (productos.some(p => !p.valor || !p.valor.trim())) {
      Alert.alert('Error', 'Todos los productos deben tener valor');
      return;
    }
    if (!formaPago || !formaPago.trim()) {
      Alert.alert('Error', 'La forma de pago es obligatoria');
      return;
    }
    setLoading(true);
    try {
      const response = await api.post('/recibos-caja', {
        numeroRC: Number(siguienteRC),
        clienteNombre: cliente.nombre,
        clienteCedula: cedula.trim(),
        clienteDireccion: cliente.direccion,
        fecha,
        productos: productos.map(p => ({
          tipo: p.tipo,
          codigo: '',
          valor: parseFloat(p.valor),
        })),
        subtotal,
        total,
        formaPago,
      });
      Alert.alert(
        'Recibo guardado',
        'El recibo quedó en estado POR DIGITAR. ¿Deseas descargar el PDF?',
        [
          { text: 'No', style: 'cancel', onPress: () => navigation.goBack() },
          {
            text: 'Descargar PDF',
            onPress: async () => {
              try {
                const reciboGuardado = response.data.data;
                const uri = await generarPDFRecibo(reciboGuardado);
                await compartirPDF(uri);
                navigation.goBack();
              } catch (pdfError) {
                console.log('Error generando PDF:', pdfError);
                Alert.alert('Error', 'No se pudo generar el PDF');
                navigation.goBack();
              }
            },
          },
        ]
      );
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

        <Text style={styles.label}>Fecha (automática)</Text>
        <TextInput style={styles.input} value={fecha} editable={false} />

        <Text style={styles.label}>Cédula del cliente (manual)</Text>
        <TextInput
          style={styles.input}
          value={cedula}
          onChangeText={setCedula}
          placeholder="Ingrese la cédula"
          keyboardType="numeric"
        />

        <Text style={styles.label}>Buscar cliente (nombre o código)</Text>
        <View style={styles.busquedaRow}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={busquedaCliente}
            onChangeText={setBusquedaCliente}
            placeholder="Escriba nombre o identificador..."
          />
          <TouchableOpacity style={styles.buscarBtn} onPress={() => buscarCliente(busquedaCliente)}>
            <Ionicons name="search" size={20} color="#FFF" />
          </TouchableOpacity>
        </View>
        {buscandoCliente && <ActivityIndicator size="small" color="#6C5CE7" />}
        {resultadosCliente.length > 0 && (
          <View style={styles.resultadosBox}>
            <ScrollView nestedScrollEnabled={true} style={{ maxHeight: 250 }}>
              {resultadosCliente.map((c) => (
                <TouchableOpacity
                  key={c._id}
                  style={styles.resultadoItem}
                  onPress={() => seleccionarCliente(c)}
                >
                  <Text style={styles.resultadoNombre}>{c.nombre}</Text>
                  <Text style={styles.resultadoInfo}>{c.identificador} - {c.direccion}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <Text style={styles.label}>Nombre del cliente</Text>
        <TextInput
          style={styles.input}
          value={cliente.nombre}
          onChangeText={(t) => setCliente({ ...cliente, nombre: t })}
          placeholder="Nombre del cliente"
        />

        <Text style={styles.label}>Dirección</Text>
        <TextInput
          style={styles.input}
          value={cliente.direccion}
          onChangeText={(t) => setCliente({ ...cliente, direccion: t })}
          placeholder="Dirección"
        />

        <Text style={styles.sectionTitle}>Productos</Text>
        {productos.map((p, index) => (
          <View key={index} style={styles.productoBlock}>
            <View style={styles.productoRow}>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={p.tipo}
                  onValueChange={(v) => actualizarProducto(index, 'tipo', v)}
                  style={styles.picker}
                >
                  <Picker.Item label="INTERNET" value="INTERNET" />
                  <Picker.Item label="TV" value="TELEVISION" />
                </Picker>
              </View>
              <TextInput
                style={[styles.input, { flex: 1, marginLeft: 8 }]}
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
  productoBlock: { marginBottom: 12, backgroundColor: '#FFF', padding: 10, borderRadius: 10 },
  productoRow: { flexDirection: 'row', alignItems: 'center' },
  pickerContainer: {
    flex: 1, borderWidth: 1, borderColor: '#DDD', borderRadius: 8, overflow: 'hidden',
  },
  picker: { height: 50, width: '100%' },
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
  busquedaRow: {
    flexDirection: 'row', alignItems: 'center', marginTop: 4,
  },
  buscarBtn: {
    backgroundColor: '#6C5CE7', padding: 10, borderRadius: 8, marginLeft: 8,
    justifyContent: 'center', alignItems: 'center',
  },
  resultadosBox: {
    backgroundColor: '#FFF', borderWidth: 1, borderColor: '#DDD',
    borderRadius: 8, marginTop: 4, maxHeight: 200,
  },
  resultadoItem: {
    padding: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0',
  },
  resultadoNombre: { fontSize: 14, fontWeight: 'bold', color: '#2D3436' },
  resultadoInfo: { fontSize: 12, color: '#636E72', marginTop: 2 },
});

export default IngresoRecibo;
