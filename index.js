console.log("1 - Arrancando...");

const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const QRCode = require('qrcode');

let qrActual = "";
const app = express();

app.get('/', async (req, res) => {
  if (!qrActual) {
    return res.send('<meta http-equiv="refresh" content="3">Esperando QR... se recarga sola');
  }
  const img = await QRCode.toDataURL(qrActual);
  res.send('<meta http-equiv="refresh" content="15"><h1>Escanea este QR rapido</h1><img src="' + img + '" style="width:300px"><p>Se actualiza solo cada 15 seg</p>');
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
      console.log("Se cerro con codigo:", code, "reiniciando en 3 seg...");
      if (code !== 401) {
        setTimeout(() => start(), 3000);
      }
    }
  });
}

start();
console.log("6 - Funcion start llamada");
