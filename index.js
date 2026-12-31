console.log("1 - Arrancando...");

const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const Tesseract = require('tesseract.js');
const pino = require('pino');
const express = require('express');
const QRCode = require('qrcode');

let qrActual = "";
const app = express();

app.get('/', async (req, res) => {
  if (!qrActual) {
    return res.send('<meta http-equiv="refresh" content="3">Bot conectado o esperando QR...');
  }
  const img = await QRCode.toDataURL(qrActual);
  res.send('<meta http-equiv="refresh" content="15"><h1>Escanea este QR rapido</h1><img src="' + img + '" style="width:300px">');
});

app.listen(process.env.PORT || 3000, () => console.log("2 - Servidor web listo"));

async function start() {
  console.log("3 - Iniciando conexion...");
  const { state, saveCreds } = await useMultiFileAuthState('sesion');
  console.log("4 - Sesion cargada, registrado:", state.creds.registered);

  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({ version, auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    console.log("5 - Update:", update.connection);
    if (update.qr) {
      qrActual = update.qr;
    }
    if (update.connection === 'open') {
      qrActual = "";
      console.log("¡BOT CONECTADO!");
    }
    if (update.connection === 'close') {
      const code = update.lastDisconnect?.error?.output?.statusCode;
      console.log("Se cerro con codigo:", code);
      if (code !== 401) {
        setTimeout(() => start(), 3000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message?.imageMessage) return;
    console.log("Llego una imagen, leyendo numeros...");

    try {
      const stream = await downloadContentFromMessage(msg.message.imageMessage, 'image');
      let buffer = Buffer.from([]);
      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk]);
      }

      const { data: { text } } = await Tesseract.recognize(buffer, 'spa');
      const numeros = text.match(/\d[\d.,]*/g);

      await sock.sendMessage(msg.key.remoteJid, {
        text: numeros ? "Números encontrados:\n\n" + numeros.join('\n') : 'No encontré números en esa imagen.'
      });
    } catch (e) {
      console.log("Error leyendo imagen:", e.message);
    }
  });
}

start();
