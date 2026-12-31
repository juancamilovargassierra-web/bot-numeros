const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const Tesseract = require('tesseract.js');
const pino = require('pino');
const express = require('express');
const QRCode = require('qrcode');

let qrActual = "";
const app = express();
app.get('/', async (req, res) => {
  if (!qrActual) return res.send("Ya está conectado o esperando QR...");
  const img = await QRCode.toDataURL(qrActual);
  res.send(`<h1>Escanea este QR con el WhatsApp del bot</h1><img src="${img}" style="width:300px">`);
});
app.listen(process.env.PORT || 3000, () => console.log("Servidor web listo"));

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('sesion');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    if (update.qr) { qrActual = update.qr; console.log("QR listo, abre la pagina web"); }
    if (update.connection === 'open') { qrActual = ""; console.log("¡BOT CONECTADO!"); }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message?.imageMessage) return;
    try {
      const stream = await downloadContentFromMessage(msg.message.imageMessage, 'image');
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
      const { data: { text } } = await Tesseract.recognize(buffer, 'spa');
      const numeros = text.match(/\d[\d.,]*/g);
      await sock.sendMessage(msg.key.remoteJid, {
        text: numeros ? `Números encontrados:\n\n${numeros.join('\n')}` : 'No encontré números en esa imagen.'
      });
    } catch (e) { console.log(e); }
  });
}
start();
