import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

function padLinea(izq, der, ancho = 42) {
  const izqStr = String(izq || '');
  const derStr = String(der || '');
  const espacios = Math.max(1, ancho - izqStr.length - derStr.length);
  return izqStr + ' '.repeat(espacios) + derStr;
}

function lineaGuiones(ancho = 42) {
  return '-'.repeat(ancho);
}

export async function generarPDFRecibo(recibo) {
  const ancho = 42; // 42 caracteres (para 80mm) - ajustar a 32 para 58mm

  const fecha = recibo.fecha ? new Date(recibo.fecha).toLocaleDateString('es-ES') : new Date().toLocaleDateString('es-ES');

  const productosTexto = (recibo.productos || []).map(p => {
    const nombre = p.tipo === 'TELEVISION' ? 'TELEVISION' : 'INTERNET';
    const etiqueta = nombre + (p.codigo ? ' ' + p.codigo : '');
    const valor = '$ ' + Number(p.valor || 0).toFixed(2);
    return padLinea(etiqueta, valor, ancho);
  }).join('\n');

  const lineas = [
    'TELECOMUNICACIONES LA RED S.A.',
    'RUC. 1792554136001 Regimen Simplificado',
    'C - QUITO',
    '2591640',
    lineaGuiones(ancho),
    'RC COORDINADOR Nro. ' + (recibo.numeroRC || ''),
    'Fecha: ' + fecha,
    lineaGuiones(ancho),
    'RECIBO DE CAJA ECUADOR',
    lineaGuiones(ancho),
    'Cliente: ' + (recibo.clienteNombre || ''),
    'C (CEDULA): # ' + (recibo.clienteCedula || ''),
    (recibo.clienteDireccion || ''),
    lineaGuiones(ancho),
    padLinea('Producto', 'Valor', ancho),
    lineaGuiones(ancho),
    productosTexto,
    lineaGuiones(ancho),
    padLinea('SUBTOTAL:', '$ ' + Number(recibo.subtotal || 0).toFixed(2), ancho),
    padLinea('TOTAL A PAGAR:', '$ ' + Number(recibo.total || 0).toFixed(2), ancho),
    lineaGuiones(ancho),
    'Forma Pago: ' + (recibo.formaPago || 'EFECTIVO COBRADOR'),
    lineaGuiones(ancho),
    'Digitador: ' + (recibo.digitadorNombre || '') + ' - ' + (recibo.digitadorRol || ''),
    lineaGuiones(ancho),
    'Revise su factura en este link:',
    'https://cableunion.comprobantes-electronicos.com',
  ];

  const texto = lineas.join('\n');

  const html = `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: 227pt auto; margin: 0; }
          body {
            font-family: 'Courier New', monospace;
            font-size: 11px;
            line-height: 1.3;
            margin: 0;
            padding: 4px;
            white-space: pre;
            width: 227pt;
          }
        </style>
      </head>
      <body>${texto}</body>
    </html>
  `;

  const { uri } = await Print.printToFileAsync({ html });
  return uri;
}

export async function compartirPDF(uri) {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri);
  }
}


import * as FileSystem from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function descargarPDFRecibo(reciboId) {
  try {
    const token = await AsyncStorage.getItem('token');
    const url = 'https://registro-visitas-api-v9tn.onrender.com/api/recibos-caja/' + reciboId + '/pdf';
    const fileUri = FileSystem.documentDirectory + 'recibo-' + reciboId + '.pdf';

    const downloadResumable = FileSystem.createDownloadResumable(
      url,
      fileUri,
      { headers: { Authorization: 'Bearer ' + token } }
    );

    const result = await downloadResumable.downloadAsync();
    if (result && result.uri) {
      await compartirPDF(result.uri);
    }
  } catch (error) {
    console.log('Error descargando PDF:', error);
  }
}
