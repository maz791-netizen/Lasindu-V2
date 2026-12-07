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

const { askAI } = require('./handlers/ai');
const botSettings = require('./commands/settings');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.send('LASINDU MINI BOT IS ALIVE!');
});

app.get('/health', (req, res) => {
  res.json({
    status: 'online',
    bot: 'LASINDU MINI'
  });
});

app.listen(PORT, () => {
  console.log(`LASINDU MINI running on port ${PORT}`);
});

const pendingSettings = new Set();

function getOwnerNumber() {
  return String(process.env.OWNER_NUMBER || '').replace(/\D/g, '');
}

function getMessageText(message) {
  const content = message.message;
  if (!content) return '';

  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    ''
  ).trim();
}

function getSenderNumber(jid) {
  return String(jid || '')
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '');
}

async function startBot() {
  const sessionDir = process.env.SESSION_DIR || './session';

  const { state, saveCreds } =
    await useMultiFileAuthState(sessionDir);

  const sock = makeWASocket({
    auth: state,
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false
  });

  sock.ev.on('creds.update', saveCreds);

  let pairingRequested = false;
  let reconnectScheduled = false;

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (connection === 'connecting') {
      console.log('جاري الاتصال بواتساب...');
    }

    // طلب رمز الربط عند بدء الاتصال إذا لم تكن الجلسة مسجلة
    if (
      !state.creds.registered &&
      !pairingRequested &&
      (connection === 'connecting' || qr)
    ) {
      const phoneNumber = String(
        process.env.WA_PHONE_NUMBER || ''
      ).replace(/\D/g, '');

      if (!phoneNumber) {
        console.log(
          'أضف رقمك مع رمز الدولة إلى WA_PHONE_NUMBER في ملف .env'
        );
      } else if (phoneNumber.length < 10 || phoneNumber.length > 15) {
        console.log('تحقق من تنسيق رقم الهاتف في ملف .env');
      } else {
        pairingRequested = true;

        try {
          await new Promise(resolve => setTimeout(resolve, 3000));

          if (state.creds.registered) {
            console.log('الجلسة أصبحت مسجلة بالفعل.');
          } else {
            const code = await sock.requestPairingCode(phoneNumber);
            console.log('رمز ربط واتساب:', code);
            console.log('أدخل الرمز في واتساب الأعمال ضمن الأجهزة المرتبطة.');
          }
        } catch (error) {
          pairingRequested = false;
          console.error(
            'تعذر إنشاء رمز الربط:',
            error.message
          );
        }
      }
    }

    if (connection === 'open') {
      console.log('تم الاتصال بواتساب بنجاح ✅');
      pairingRequested = false;
      reconnectScheduled = false;
    }

    if (connection === 'close') {
      const statusCode =
        lastDisconnect?.error?.output?.statusCode;

      console.log('رمز الانقطاع:', statusCode);
      console.log(
        'تفاصيل الخطأ:',
        lastDisconnect?.error?.message
      );
      console.log(
        'نوع الخطأ:',
        lastDisconnect?.error?.name
      );

      console.log('انقطع الاتصال بواتساب.');

      const shouldReconnect =
        statusCode !== DisconnectReason.loggedOut;

      if (shouldReconnect && !reconnectScheduled) {
        reconnectScheduled = true;

        console.log('ستتم محاولة إعادة الاتصال بعد 5 ثوانٍ...');

        setTimeout(() => {
          startBot().catch(error => {
            console.error('فشل إعادة تشغيل البوت:', error.message);
          });
        }, 5000);
      } else if (!shouldReconnect) {
        console.log(
          'تم تسجيل الخروج. لن تتم إعادة الاتصال تلقائيًا.'
        );
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const message of messages) {
      try {
        if (!message.message) continue;
        if (message.key.fromMe) continue;

        const jid = message.key.remoteJid;

        if (!jid || jid === 'status@broadcast') continue;

        const text = getMessageText(message);
        if (!text) continue;

        const senderJid =
          message.key.participant || jid;

        const senderNumber = getSenderNumber(senderJid);
        const ownerNumber = getOwnerNumber();

        const isOwner =
          ownerNumber && senderNumber === ownerNumber;

        // فتح قائمة الإعدادات
        if (text.toLowerCase() === '.autotoggle') {
          if (!isOwner) {
            await sock.sendMessage(jid, {
              text: 'هذا الأمر مخصص لمالك البوت فقط.'
            });
            continue;
          }

          pendingSettings.add(jid);

          await sock.sendMessage(jid, {
            text: botSettings.menu()
          });

          continue;
        }

        // إلغاء قائمة الإعدادات
        if (
          isOwner &&
          pendingSettings.has(jid) &&
          text === 'الغاء'
        ) {
          pendingSettings.delete(jid);

          await sock.sendMessage(jid, {
            text: 'تم إغلاق قائمة الإعدادات.'
          });

          continue;
        }

        // تغيير إعداد عند إرسال رقمه
        if (
          isOwner &&
          pendingSettings.has(jid) &&
          /^(0|[1-9]|1[0-2])$/.test(text)
        ) {
          const number = Number(text);

          if (number === 0) {
            pendingSettings.delete(jid);

            await sock.sendMessage(jid, {
              text: 'تم الرجوع من قائمة الإعدادات.'
            });

            continue;
          }

          const result = botSettings.toggle(number);

          await sock.sendMessage(jid, {
            text: `${result.message}\n\n${botSettings.menu()}`
          });

          continue;
        }

        // تنفيذ الأوامر
        let reply = commandReply(text);

        // الردود الجاهزة ثم الذكاء الاصطناعي
        if (!reply && botSettings.isEnabled(4)) {
          reply = autoReply(text);

          if (!reply) {
            reply = await askAI(text, jid);
          }
        }

        if (reply) {
          await sock.sendMessage(jid, {
            text: String(reply)
          });
        }

      } catch (error) {
        console.error(
          'خطأ في معالجة الرسالة:',
          error.message
        );
      }
    }
  });
}

startBot().catch(error => {
  console.error('فشل تشغيل البوت:', error);
});
