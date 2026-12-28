import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

export async function generarPDFRecibo(recibo) {
  const productosHtml = (recibo.productos || []).map(p => {
    const nombre = p.tipo === 'TELEVISION' ? 'TELEVISION' : 'INTERNET';
    return `
      <tr>
        <td style="padding: 4px 0;">${nombre} ${p.codigo || ''}</td>
        <td style="text-align: right; padding: 4px 0;">$ ${Number(p.valor || 0).toFixed(2)}</td>
      </tr>
    `;
  }).join('');

  const fecha = recibo.fecha ? new Date(recibo.fecha).toLocaleDateString('es-ES') : new Date().toLocaleDateString('es-ES');

  const html = `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Courier New', monospace; font-size: 12px; padding: 20px; }
          .header { text-align: center; margin-bottom: 10px; }
          .header h1 { font-size: 14px; margin: 0; }
          .header p { margin: 2px 0; }
          .line { border-top: 1px dashed #000; margin: 8px 0; }
          .row { display: flex; justify-content: space-between; margin: 2px 0; }
          table { width: 100%; border-collapse: collapse; }
          .total { font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>TELECOMUNICACIONES LA RED S.A.</h1>
          <p>RUC. 1792554136001 Regimen Simplificado</p>
          <p>C - QUITO</p>
          <p>2591640</p>
        </div>
        <div class="line"></div>
        <div>RC COORDINADOR Nro. ${recibo.numeroRC || ''}</div>
        <div>Fecha: ${fecha}</div>
        <div class="line"></div>
        <div>RECIBO DE CAJA ECUADOR</div>
        <div class="line"></div>
        <div>Cliente: ${recibo.clienteNombre || ''}</div>
        <div>C (CEDULA): # ${recibo.clienteCedula || ''}</div>
        <div>${recibo.clienteDireccion || ''}</div>
        <div class="line"></div>
        <table>
          <tr>
            <th style="text-align: left;">Producto</th>
            <th style="text-align: right;">Valor</th>
          </tr>
          ${productosHtml}
        </table>
        <div class="line"></div>
        <div class="row"><span>SUBTOTAL:</span><span>$ ${Number(recibo.subtotal || 0).toFixed(2)}</span></div>
        <div class="row total"><span>TOTAL A PAGAR:</span><span>$ ${Number(recibo.total || 0).toFixed(2)}</span></div>
        <div class="line"></div>
        <div>Forma Pago: ${recibo.formaPago || 'EFECTIVO COBRADOR'}</div>
        <div class="line"></div>
        <div>Digitador: ${recibo.digitadorNombre || ''} - ${recibo.digitadorRol || ''}</div>
        <div class="line"></div>
        <div style="font-size: 10px;">Revise su factura en este link:</div>
        <div style="font-size: 10px;">https://cableunion.comprobantes-electronicos.com</div>
      </body>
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
