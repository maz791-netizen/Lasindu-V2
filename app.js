require('dotenv').config();
const http = require('http');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 8080;
const PHONE_NUMBER = (process.env.WA_PHONE_NUMBER || '').replace(/\D/g, '');
const SESSION_DIR = './session';

let sock;

const mazenReplies = ["يا هلا ومرحبا بمازن، صاحب البوت الأسطوري! أمرك تدلل 👑", "تفضل يا مازن، أخوك المبرمج تحت خدمتك في أي وقت 🤍✨"];
const greetings = ["صباح الورد والسرور ☀️", "صباحك سكر يا عسل 🍯", "مساء الورد والهدوء 🌙", "الحمدلله بخير دامك بخير ❤️"];

const emojiReplies = {
    '😂': ['ضحكتك تفتح النفس 😂', 'الله يبعد عنك الحزن 😂'],
    '🤣': ['دوم هالضحكة 🤣', 'ضحكتك من القلب 😂'],
    '❤️': ['قلبي معك ❤️', 'الحب كله لك ❤️'],
    '💖': ['قلوب وردية لك 💖', 'حبك في قلبي 💖'],
    '💋': ['بوسة على الخد 💋', 'قبلة على الجبين 💋'],
    '😘': ['بوسة لروحك الطيبة 😘', 'خد البوسة وروح 😘'],
    '🌹': ['وردة لشخص يستاهل 🌹', 'يا زين الورد 🌹'],
    '🫂': ['تعال حضن 🫂', 'الحضن الدافئ 🤍'],
    '🥺': ['لا تنظر لي بهذه العيون 🥺', 'قلبي راح يرحمك 🥺'],
    '😭': ['لا تصيح، الدنيا ما تسوى 😭', 'الله يفرج همك 🤍']
};

const randomReply = (list) => list[Math.floor(Math.random() * list.length)];

function findReply(text) {
    const message = text.toLowerCase().trim();
    
    if (message.includes('مازن')) return randomReply(mazenReplies);
    if (message.includes('صباح الخير') || message.includes('صباحو')) return randomReply(greetings);
    if (message.includes('مساء الخير') || message.includes('مساء النور')) return randomReply(greetings);
    if (message.includes('كيفك') || message.includes('كيف حالك') || message.includes('اخبارك')) return 'الحمدلله بخير دامك بخير ❤️';
    if (message.includes('السلام عليكم') || message.includes('سلام')) return 'وعليكم السلام ورحمة الله وبركاته 🌹';
    if (message.includes('شكرا') || message.includes('مشكور')) return 'العفو، يسعدنا خدمتك 🤍';
    if (message.includes('هلا') || message.includes('مرحبا')) return 'أهلاً وسهلاً 🌹';

    for (const [emoji, replies] of Object.entries(emojiReplies)) {
        if (text.includes(emoji)) return randomReply(replies);
    }
    
    return null; // لا يوجد رد افتراضي (إذا لم يجد الكلمة، لن يرد)
}

http.createServer((req, res) => { res.end('ALIVE'); }).listen(PORT);

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    sock = makeWASocket({ auth: state, browser: Browsers.ubuntu('Chrome'), printQRInTerminal: false });

    sock.ev.on('creds.update', saveCreds);
    
    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'connecting' && !state.creds.registered && PHONE_NUMBER) {
            try {
                const code = await sock.requestPairingCode(PHONE_NUMBER);
                console.log(`🔑 رمز الاقتران: ${code}`);
            } catch (error) { console.log('خطأ في طلب الرمز'); }
        }
        if (connection === 'open') console.log('✅ تم الاتصال بواتساب بنجاح');
        if (connection === 'close') {
            if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) setTimeout(startBot, 3000);
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        if (!msg.message || msg.key.fromMe) return;
        
        const jid = msg.key.remoteJid;
        const text = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
        if (!text) return;

        const reply = findReply(text);
        if (reply) {
            await sock.sendMessage(jid, { text: reply });
        }
    });
}

startBot();
