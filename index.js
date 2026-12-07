require('dotenv').config();
const http = require('http');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 8080;
const SESSION_DIR = './session';

let sock;

// 🌟 الردود المخصصة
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
    if (message.includes('صباح الخير') || message.includes('مساء الخير')) return randomReply(greetings);
    if (message.includes('كيفك') || message.includes('كيف حالك')) return 'الحمدلله بخير دامك بخير ❤️';
    if (message.includes('السلام عليكم')) return 'وعليكم السلام ورحمة الله وبركاته 🌹';
    if (message.includes('شكرا')) return 'العفو، يسعدنا خدمتك 🤍';

    for (const [emoji, replies] of Object.entries(emojiReplies)) {
        if (text.includes(emoji)) return randomReply(replies);
    }
    
    return null; // إذا لم يجد الكلمة، لن يرد
}

http.createServer((req, res) => { res.end('ALIVE'); }).listen(PORT);

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    sock = makeWASocket({ auth: state, browser: Browsers.ubuntu('Chrome'), printQRInTerminal: false });

    sock.ev.on('creds.update', saveCreds);
    
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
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
