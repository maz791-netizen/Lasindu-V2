/*
╔══════════════════════════════════════╗
║        LASINDU MINI BOT V12.0        ║
║        Programmer: Mazen Al-Zubair  ║
║        المبرمج: مازن الزبير         ║
║        جميع الحقوق محفوظة           ║
╚══════════════════════════════════════╝
*/

require('dotenv').config();
const fs = require('fs');
const http = require('http');
const axios = require('axios');

const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    Browsers
} = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 8080;
const PHONE_NUMBER = (process.env.WA_PHONE_NUMBER || '').replace(/\D/g, '');
const OWNER_NUMBER = (process.env.OWNER_NUMBER || PHONE_NUMBER).replace(/\D/g, '');
const GROQ_API_KEY = process.env.GROQ_API_KEY || '';

const SESSION_DIR = './session';
const ABSENCE_FILE = './absence-data.json';

let sock;
let pairingRequested = false;
let absenceMode = false;

const processedMessages = new Set();
const absenceReplied = new Set();
const activeRiddles = new Map();

const normalizeText = (text) => String(text || '').toLowerCase().trim().replace(/[؟?!.,،؛:]/g, '').replace(/\s+/g, ' ');
const randomReply = (list) => list[Math.floor(Math.random() * list.length)];
const isOwner = (jid) => {
    const number = String(jid || '').split('@')[0].split(':')[0];
    return OWNER_NUMBER && number === OWNER_NUMBER;
};

// ==========================================
// 🌟 تحميل وحفظ بيانات الغياب
// ==========================================
function loadAbsenceData() {
    try {
        if (fs.existsSync(ABSENCE_FILE)) {
            const data = JSON.parse(fs.readFileSync(ABSENCE_FILE, 'utf8'));
            absenceMode = Boolean(data.absenceMode);
        }
    } catch (error) { console.log('Absence data error:', error.message); }
}
function saveAbsenceData() {
    try {
        fs.writeFileSync(ABSENCE_FILE, JSON.stringify({ absenceMode }, null, 2));
    } catch (error) { console.log('Save absence error:', error.message); }
}
loadAbsenceData();

// ==========================================
// 🌟 قاعدة بيانات النكات والألغاز
// ==========================================
const jokesList = [
    "مرة واحد اشترى سرير، نام عليه بالتقسيط 😂",
    "واحد سأل الكمبيوتر: ليش زعلان؟ قال عندي مشاكل في الذاكرة 🤣",
    "واحد دخل اختبار ذكاء، خرج يسأل عن النتيجة 😂"
];

const riddlesList = [
    { q: "ما هو الشيء الذي كلما زاد نقص؟", a: "العمر" },
    { q: "ما هو الشيء الذي يكتب ولا يقرأ؟", a: "القلم" }
];

// ==========================================
// 🌟 الردود التلقائية (الشاملة)
// ==========================================
const replyGroups = [
    // ردود التحيات
    { words: ['صباح الخير', 'صباحو', 'صباح الورد'], replies: ['صباح الورد والسرور ☀️', 'صباحك سكر يا عسل 🍯', 'صباحك فل وياسمين ✨'] },
    { words: ['مساء الخير', 'مساء النور'], replies: ['مساء الورد والهدوء 🌙', 'مساءك نور وسرور ✨', 'مساءك فل وكادي 🦋'] },
    { words: ['كيفك', 'كيف حالك', 'اخبارك', 'شخبارك'], replies: ['الحمدلله بخير دامك بخير ❤️', 'بخير ما دام الكلام الجميل موجود 😄', 'تمام وأنت كيفك؟ 🤍'] },
    { words: ['السلام عليكم', 'سلام عليكم'], replies: ['وعليكم السلام ورحمة الله وبركاته 🌹', 'وعليكم السلام، حيّاك الله 🤍'] },
    
    // ردود عامة
    { words: ['طفشان', 'ملل'], replies: ['الطفش يحتاج له إجازة من الطفش نفسه 😂', 'خلّنا نطرد الملل بنكتة 🤣'] },
    { words: ['هههه', 'ههههه'], replies: ['دوم هالضحكة 🤣', 'ضحكتك وصلت إلى المعالج 😂'] },
    { words: ['وينك'], replies: ['موجود، بس كنت أبحث عن نفسي 😂', 'هنا، لا تشغل فريق البحث 🤣'] },
    { words: ['شكرا', 'مشكور', 'العفو'], replies: ['العفو، يسعدنا خدمتك 🤍', 'لا شكر على واجب 🌷'] },
    { words: ['مع السلامة', 'باي', 'تصبح على خير'], replies: ['في أمان الله 🤍', 'ليلة سعيدة 🌙'] },
    
    // ردود رومانسية
    { words: ['أحبك', 'يا روحي', 'يا قلبي', 'حياتي', 'حبيبي', 'حبيبتي', 'عمري'], replies: ['يا سلام على الكلام الجميل 🤍', 'الله يديم المحبة ❤️', 'تدلل يا غالي 🌹'] },
    
    // ردود مازن
    { words: ['مازن', 'يا مازن'], replies: ['يا هلا ومرحبا بمازن، صاحب البوت الأسطوري! أمرك تدلل 👑', 'تفضل يا مازن، أخوك المبرمج تحت خدمتك في أي وقت 🤍✨'] },
    { words: ['من المبرمج', 'من صنعك', 'من انت', 'من أنت'], replies: ['أنا LASINDU MINI، المبرمج مازن الزبير هو من صنعني 👑'] }
];

// ==========================================
// 🌟 الردود على الإيموجيات
// ==========================================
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
    '😭': ['لا تصيح، الدنيا ما تسوى 😭', 'الله يفرج همك 🤍'],
    '🤔': ['تفكير 🤔', 'في شي محيرك؟ 🤔'],
    '🌚': ['ليش الوجه الأسود هذا؟ 😂', 'ابتسم 🌚'],
    '✨': ['لمعة ✨', 'نور ✨'],
    '☀️': ['شمس ☀️', 'صباح الخير ☀️']
};

function findEmojiReply(text) {
    for (const [emoji, replies] of Object.entries(emojiReplies)) {
        if (text.includes(emoji)) return randomReply(replies);
    }
    return null;
}

function findAutomaticReply(text) {
    const message = normalizeText(text);
    
    // فحص الإيموجيات أولاً
    const emojiReply = findEmojiReply(text);
    if (emojiReply) return emojiReply;

    // فحص الكلمات المفتاحية
    for (const group of replyGroups) {
        if (group.words.some(word => message.includes(normalizeText(word)))) {
            return randomReply(group.replies);
        }
    }
    
    // 🌟 لا يوجد رد افتراضي (إذا لم يجد الكلمة، لن يرد)
    return null;
}

// ==========================================
// القائمة الفخمة
// ==========================================
function mainMenu() {
    return `╭─────♡◉◉◉♡─────⌬\n💖 *Hello User...!* 🌸\n🌷 *Welcome to 𝐋𝐀𝐒𝐈𝐍𝐃𝐔 𝐌𝐈𝐍𝐈 Menu* ✨\n╰─────♡◉◉◉♡─────⌬\n\n🔰 *Prefix:* [ . ]\n\n✨ *Reply with a number:* ✨\n① 🛠️ System\n② 🎮 Fun & Games\n③ 🧠 AI Chat\n④ 🛠️ Tools\n⑤ 👥 Group Admin\n⑥ 📥 Downloads\n⑦ 🖼️ Media & Stickers\n⑧ 🌐 Info\n⑨ 💎 Premium\n⑩ 📜 ALL COMMANDS (.allmenu)\n─────────────── 🌸\n🌐 *LASINDU MINI Bot* 💕\n> © المبرمج: مازن الزبير`;
}

// ==========================================
// الذكاء الاصطناعي
// ==========================================
async function askAI(question) {
    if (!GROQ_API_KEY) return 'ميزة الذكاء الاصطناعي غير مفعلة.';
    try {
        const response = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
            model: 'llama-3.3-70b-versatile',
            messages: [{ role: 'system', content: 'أنت مساعد عربي مهذب.' }, { role: 'user', content: question }],
        }, { headers: { Authorization: `Bearer ${GROQ_API_KEY}`, 'Content-Type': 'application/json' } });
        return response.data.choices[0].message.content;
    } catch (error) { return 'تعذر الاتصال بالذكاء الاصطناعي.'; }
}

// ==========================================
// تنفيذ الأوامر
// ==========================================
async function handleCommand(text, jid) {
    const command = text.trim().toLowerCase();

    if (activeRiddles.has(jid)) {
        const currentRiddle = activeRiddles.get(jid);
        if (normalizeText(text) === normalizeText(currentRiddle.a)) {
            activeRiddles.delete(jid); 
            await sock.sendMessage(jid, { text: `🎉 *أحسنت يا حلوو 🤍✨*` });
            return true;
        } else {
            if (!text.startsWith('.')) {
                activeRiddles.delete(jid);
                await sock.sendMessage(jid, { text: `❌ *الاجابة غلط يا غبي🐒👌🏻*\nالإجابة الصحيحة هي: *${currentRiddle.a}*` });
                return true;
            }
        }
    }

    if (command === '.غياب' || command === '.حضور') {
        if (!isOwner(jid)) return sock.sendMessage(jid, { text: 'هذا الأمر للمالك فقط.' });
        absenceMode = (command === '.غياب');
        absenceReplied.clear();
        saveAbsenceData();
        await sock.sendMessage(jid, { text: absenceMode ? '✅ تم تفعيل وضع الغياب (سأرد على الناس بأسلوب راقٍ يليق بك).' : '✅ تم إيقاف وضع الغياب.' });
        return true;
    }

    if (command === '.القائمة' || command === '.menu') { await sock.sendMessage(jid, { text: mainMenu() }); return true; }
    if (command === '.نكتة' || command === '.نكته') { await sock.sendMessage(jid, { text: randomReply(jokesList) }); return true; }
    if (command === '.لغز') { 
        const riddle = randomReply(riddlesList); 
        activeRiddles.set(jid, riddle); 
        await sock.sendMessage(jid, { text: `🧠 *لغز:* ${riddle.q}\n\n_أرسل إجابتك الآن._` }); 
        return true; 
    }

    if (command.startsWith('.ai ') || command.startsWith('.ذكاء ')) {
        const question = text.slice(text.indexOf(' ') + 1).trim();
        if (!question) { await sock.sendMessage(jid, { text: 'اكتب سؤالك.' }); return true; }
        await sock.sendMessage(jid, { text: 'جاري التفكير... 🧠' });
        await sock.sendMessage(jid, { text: await askAI(question) });
        return true;
    }
    return false;
}

// ==========================================
// تشغيل البوت
// ==========================================
async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);
    sock = makeWASocket({ auth: state, browser: Browsers.ubuntu('Chrome'), printQRInTerminal: false });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async update => {
        const { connection, lastDisconnect } = update;
        if (connection === 'connecting' && !state.creds.registered && PHONE_NUMBER && !pairingRequested) {
            pairingRequested = true;
            try {
                const code = await sock.requestPairingCode(PHONE_NUMBER);
                console.log(`🔑 رمز الاقتران: ${code}`);
            } catch (error) { pairingRequested = false; }
        }
        if (connection === 'open') console.log('✅ تم الاتصال بواتساب بنجاح');
        if (connection === 'close') {
            if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) setTimeout(startBot, 4000);
        }
    });

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify') return;
        for (const msg of messages) {
            try {
                if (!msg.message || msg.key.fromMe) continue;
                
                const jid = msg.key.remoteJid;
                if (!jid || jid === 'status@broadcast' || jid.endsWith('@g.us')) continue; 

                const id = msg.key.id;
                if (!id || processedMessages.has(id)) continue;
                processedMessages.add(id);

                const content = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
                const text = String(content).trim();
                if (!text) continue;

                if (await handleCommand(text, jid)) continue;

                // 🌟 الرد الراقي في وضع الغياب
                if (absenceMode && !isOwner(jid)) {
                    if (!absenceReplied.has(jid)) {
                        absenceReplied.add(jid);
                        await sock.sendMessage(jid, { 
                            text: `╭━━〔 🌹 〕━━╮\nأهلاً بك،\nمازن مشغول حالياً أو غير متصل 📴\nلكن رسالتك وصلت وسيراها فور عودته.\nنشكر لك تواصلك وتفهمك 🤍\n╰━━〔 👑 〕━━╯` 
                        });
                    }
                    continue;
                }

                const autoReply = findAutomaticReply(text);
                if (autoReply) await sock.sendMessage(jid, { text: autoReply });

            } catch (error) { console.log('Message error:', error.message); }
        }
    });
}

http.createServer((req, res) => { res.end('LASINDU MINI BOT IS ALIVE! 🤖'); }).listen(PORT);
startBot().catch(error => console.log('Startup error:', error));
