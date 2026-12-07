// LASINDU MINI
// Programmer: Mazen Al-Zubair

require('dotenv').config();

const express = require('express');

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    Browsers
} = require('@whiskeysockets/baileys');

const {
    mainMenu,
    autoReply,
    commandReply
} = require('./commands');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('LASINDU MINI is running 🤖');
});

app.get('/health', (req, res) => {
    res.json({ status: 'online' });
});

app.listen(PORT, () => {
    console.log(`LASINDU MINI running on port ${PORT}`);
});

async function startBot() {
    const phoneNumber = (process.env.WA_PHONE_NUMBER || '')
        .replace(/\D/g, '');

    if (!phoneNumber) {
        console.log('خطأ: أضف رقم واتساب في ملف .env');
        return;
    }

    const { state, saveCreds } = await useMultiFileAuthState(
        process.env.SESSION_DIR || './session'
    );

    const sock = makeWASocket({
        auth: state,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        markOnlineOnConnect: false
    });

    let pairingRequested = false;

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'connecting') {
            console.log('⏳ جاري الاتصال بواتساب...');
        }

        if (connection === 'open') {
            console.log('✅ تم اتصال LASINDU MINI بواتساب!');
        }

        if (
            !state.creds.registered &&
            !pairingRequested &&
            connection === 'connecting'
        ) {
            pairingRequested = true;

            try {
                await new Promise(resolve => setTimeout(resolve, 3000));

                const code = await sock.requestPairingCode(phoneNumber);

                console.log('\n================================');
                console.log('🔐 رمز ربط LASINDU MINI:');
                console.log(code);
                console.log('================================\n');
                console.log('أدخل الرمز من واتساب > الأجهزة المرتبطة.');
            } catch (error) {
                pairingRequested = false;
                console.error('تعذر إنشاء رمز الربط:', error.message);
            }
        }

        if (connection === 'close') {
            const statusCode =
                lastDisconnect?.error?.output?.statusCode;

            if (statusCode !== DisconnectReason.loggedOut) {
                console.log('⚠️ انقطع الاتصال، ستتم إعادة المحاولة...');
                setTimeout(startBot, 3000);
            } else {
                console.log('تم تسجيل الخروج. احذف جلسة الربط وأعد الإعداد عند الحاجة.');
            }
        }
    });

const botSentMessageIds = new Set();

sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages) {
        if (!message.message) continue;

        const jid = message.key.remoteJid;

        if (!jid || jid === 'status@broadcast') continue;

        // تجاهل رسائل البوت التي أرسلها بنفسه
        if (
            message.key.fromMe &&
            botSentMessageIds.has(message.key.id)
        ) {
            continue;
        }

        const content = message.message;

        const text =
            content.conversation ||
            content.extendedTextMessage?.text ||
            content.imageMessage?.caption ||
            content.videoMessage?.caption ||
            '';

        if (!text.trim()) continue;

        console.log('📩 رسالة جديدة:', text);

        let reply = commandReply(text);

        if (!reply) {
            reply = autoReply(text);
        }

        if (reply) {
            try {
                const sent = await sock.sendMessage(jid, {
                    text: reply
                });

                if (sent?.key?.id) {
                    botSentMessageIds.add(sent.key.id);
                }

                if (botSentMessageIds.size > 1000) {
                    const oldest =
                        botSentMessageIds.values().next().value;

                    botSentMessageIds.delete(oldest);
                }

                console.log('✅ تم إرسال الرد.');

            } catch (error) {
                console.error(
                    'خطأ في إرسال الرد:',
                    error.message
                );
            }
        }
    }
});

});
