require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers, delay } = require('@whiskeysockets/baileys');
const http = require('http');

const PORT = process.env.PORT || 8080;
const PHONE_NUMBER = (process.env.WA_PHONE_NUMBER || '').replace(/\D/g, '');
const SESSION_DIR = './session';

let sock;
let pairingRequested = false;

http.createServer((req, res) => { res.end('ALIVE'); }).listen(PORT);

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    sock = makeWASocket({ auth: state, browser: Browsers.ubuntu('Chrome'), printQRInTerminal: false });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        
        if (connection === 'connecting') console.log('جاري الاتصال...');

        // طلب رمز الاقتران مع مهلة 20 ثانية
        if (connection === 'connecting' && !state.creds.registered && PHONE_NUMBER && !pairingRequested) {
            pairingRequested = true;
            try {
                console.log('انتظار 20 ثانية لاستقرار الاتصال...');
                await delay(20000); // مهلة 20 ثانية
                console.log('جاري طلب رمز الاقتران...');
                const code = await sock.requestPairingCode(PHONE_NUMBER);
                console.log('================================');
                console.log(`🔑 رمز الاقتران: ${code}`);
                console.log('================================');
            } catch (error) { 
                pairingRequested = false; 
                console.log('فشل طلب الرمز:', error.message);
            }
        }
        
        if (connection === 'open') console.log('✅ تم الاتصال بواتساب بنجاح');
        
        if (connection === 'close') {
            if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) setTimeout(startBot, 4000);
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;
        const sender = msg.key.remoteJid;
        const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || "").trim();
        await sock.sendMessage(sender, { text: `أهلاً بك! لقد استلمت رسالتك: "${text}" 🤖` });
    });
}

startBot();
