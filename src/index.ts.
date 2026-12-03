
import makeWASocket, {
  DisconnectReason,
  downloadMediaMessage,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  type WAMessage
} from '@cielstave/baileys';

import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { convertVideoToSoundSticker } from './convert.js';

const logger = pino({ level: 'silent' });

async function processVideo(sock: any, message: WAMessage): Promise<void> {
  const jid = message.key.remoteJid;

  if (!jid || !jid.endsWith('@g.us')) return;
  if (message.key.fromMe) return;

  const video = message.message?.videoMessage;
  if (!video) return;

  try {
    console.log('Wavix recebeu um vídeo.');

    const buffer = await downloadMediaMessage(
      message,
      'buffer',
      {},
      {
        logger,
        reuploadRequest: sock.updateMediaMessage
      }
    ) as Buffer;

    const result = await convertVideoToSoundSticker(buffer);

    await sock.sendAudioSticker(
      jid,
      result.sticker,
      result.audio,
      { isAnimated: true }
    );

    console.log('Figurinha com som enviada!');
  } catch (error) {
    console.error('Erro ao criar figurinha:', error);
    await sock.sendMessage(jid, {
      text: 'Não consegui converter esse vídeo. Tente outro arquivo.'
    });
  }
}

async function iniciarWavix(): Promise<void> {
  const { state, saveCreds } =
    await useMultiFileAuthState('sessao');

  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ['Wavix Bot', 'Chrome', '1.0.0']
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', ({ connection, lastDisconnect, qr }) => {
    if (qr) {
      qrcode.generate(qr, { small: true });
    }

    if (connection === 'open') {
      console.log('WAVIX CONECTADO!');
    }

    if (connection === 'close') {
      const statusCode =
        (lastDisconnect?.error as any)?.output?.statusCode;

      if (statusCode !== DisconnectReason.loggedOut) {
        void iniciarWavix();
      } else {
        console.log('Sessão encerrada. Conecte novamente.');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages) {
      await processVideo(sock, message);
    }
  });
}

iniciarWavix().catch(console.error);

