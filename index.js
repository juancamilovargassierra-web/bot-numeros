console.log("1. Iniciando bot...");

const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage, DisconnectReason } = require('@whiskeysockets/baileys');
const Tesseract = require('tesseract.js');
const pino = require('pino');

process.on('unhandledRejection', (e) => console.log("ERROR:", e));
process.on('uncaughtException', (e) => console.log("ERROR FATAL:", e));

async function start() {
  console.log("2. Cargando sesion...");
  const { state, saveCreds } = await useMultiFileAuthState('sesion');
  
  const sock = makeWASocket({ 
    auth: state, 
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false
  });
  sock.ev.on('creds.update', saveCreds);
  console.log("3. Socket creado, registrado:", state.creds.registered);

  sock.ev.on('connection.update', async (update) => {
    console.log("Conexion:", update.connection, update.lastDisconnect?.error?.message || '');
    if (update.connection === 'close') {
      const shouldReconnect = update.lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) start();
    }
    if (update.connection === 'open') {
      console.log("¡BOT CONECTADO!");
    }
  });

  if (!state.creds.registered) {
    setTimeout(async () => {
      try {
        console.log("4. Pidiendo codigo...");
        const code = await sock.requestPairingCode("573044638145");
        console.log("TU CODIGO ES:", code);
      } catch (e) {
        console.log("Error pidiendo codigo:", e.message);
      }
    }, 3000);
  }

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
    } catch (e) {
      console.log(e);
    }
  });
}
start();
