const { default: makeWASocket, useMultiFileAuthState, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const Tesseract = require('tesseract.js');
const pino = require('pino');

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('sesion');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  // Te muestra el QR para vincular el número del bot
  sock.ev.on('connection.update', ({ qr }) => {
    if (qr) console.log('Escanea este QR con el WhatsApp del bot:', qr);
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message?.imageMessage) return; // Solo si es imagen

    try {
      // 1. Descargar imagen
      const stream = await downloadContentFromMessage(msg.message.imageMessage, 'image');
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

      // 2. Leer números con OCR en español
      const { data: { text } } = await Tesseract.recognize(buffer, 'spa');

      // 3. Sacar solo los números
      const numeros = text.match(/\d[\d.,]*/g);

      if (!numeros) {
        await sock.sendMessage(msg.key.remoteJid, { text: 'No encontré números en esa imagen.' });
        return;
      }

      // 4. Enviarlos en texto, uno por línea, listos para copiar
      await sock.sendMessage(msg.key.remoteJid, {
        text: `Números encontrados:\n\n${numeros.join('\n')}`
      });

    } catch (e) {
      console.log(e);
    }
  });
}
start();
