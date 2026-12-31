console.log("1 - Arrancando...");

const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const QRCode = require('qrcode');

let qrActual = "";
const app = express();
app.get('/', async (req, res) => {
  if (!qrActual) return res.send('<meta http-equiv="refresh" content="3">Esperando QR... se recarga sola');
  const img = await QRCode.toDataURL(qrActual);
  res.send(`<h1>Escanea este QR</h1><img src="${img}" style="width:300px">`);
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
    console.log("5 - Update de conexion:", JSON.stringify(update));
    if (update.qr) qrActual = update.qr;
    if (update.connection === 'open') console.log("¡BOT CONECTADO!");
  });
}
start();
console.log("6 - Funcion start llamada");
