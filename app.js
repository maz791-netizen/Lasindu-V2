const { default: makeWASocket, useMultiFileAuthState, delay, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');

// إعداد السجل (Logger) لإخفاء الرسائل المزعجة
const logger = pino({ level: 'silent' });

async function startBot() {
    // 1. إعداد حالة المصادقة (يتم حفظ الجلسة في مجلد auth_info)
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    
    // جلب أحدث إصدار من Baileys لتجنب أخطاء الاتصال
    const { version, isLatest } = await fetchLatestBaileysVersion();
    console.log(`استخدام إصدار Baileys: ${version.join('.')}, هل هو الأحدث: ${isLatest}`);

    // 2. إنشاء اتصال واتساب
    const sock = makeWASocket({
        version,
        logger,
        auth: state,
        printQRInTerminal: false, // نغلق QR لأننا سنستخدم رمز الاقتران
        browser: ["Ubuntu", "Chrome", "20.0.04"], // تعريف الجهاز
    });

    // 3. تحديث ملفات الجلسة عند أي تغيير
    sock.ev.on('creds.update', saveCreds);

    // 4. طلب رمز الاقتران إذا لم يكن هناك جلسة مسجلة
    if (!sock.authState.creds.registered) {
        // ⚠️ قم بتغيير هذا الرقم إلى رقم هاتفك مع رمز الدولة (بدون + وبدون أصفار)
        const phoneNumber = '967784693919'; 
        
        // تأخير بسيط لضمان استقرار الاتصال قبل طلب الرمز
        await delay(3000); 
        
        try {
            const code = await sock.requestPairingCode(phoneNumber);
            console.log(`\n=========================================`);
            console.log(`🔑 رمز الاقتران الخاص بك هو: ${code}`);
            console.log(`⏳ يرجى إدخاله في واتساب خلال دقيقتين.`);
            console.log(`=========================================\n`);
            
            // 💡 هذا الجزء هو ما يمنع إغلاق العملية فوراً:
            // نضع البوت في حالة انتظار طويلة (3 دقائق) لضمان عدم انتهاء الرمز
            await delay(180000); 
        } catch (error) {
            console.error('خطأ أثناء طلب رمز الاقتران:', error);
        }
    }

    // 5. معالجة الأخطاء وإعادة الاتصال
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            const shouldReconnect = statusCode !== DisconnectReason.loggedOut; 
            
            console.log(`انقطع الاتصال. رمز الحالة: ${statusCode}`);

            if (shouldReconnect) {
                console.log('جاري إعادة المحاولة بعد 5 ثوانٍ...');
                // ⏳ تأخير 5 ثوانٍ قبل إعادة الاتصال لمنع خطأ Conflict
                setTimeout(() => startBot(), 5000); 
            } else {
                console.log('تم تسجيل الخروج من واتساب. يرجى حذف مجلد الجلسة وإعادة التشغيل.');
            }
        } else if (connection === 'open') {
            console.log('✅ تم الاتصال بنجاح! البوت الآن متصل.');
        }
    });

    // 6. استقبال الرسائل ومعالجتها
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        
        // تجاهل الرسائل الفارغة أو التي لا تحتوي على نص
        if (!msg.message) return;

        // استخراج النص من الرسالة
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
        
        // تجاهل الرسائل المرسلة من البوت نفسه (لمنع التكرار)
        if (msg.key.fromMe) return;

        console.log(`📩 رسالة واردة من ${msg.key.remoteJid}: ${text}`);

        // 💡 هنا تضع كود الردود التلقائية الخاصة بك
        // مثال: إذا كانت الرسالة "السلام عليكم" رد بـ "وعليكم السلام"
        if (text === 'السلام عليكم' || text === 'سلام') {
            await sock.sendMessage(msg.key.remoteJid, { text: 'وعليكم السلام ورحمة الله وبركاته 🌹' });
        } 
        else if (text === 'صباح الخير') {
            await sock.sendMessage(msg.key.remoteJid, { text: 'صباح النور والسرور ☀️' });
        }
        else if (text === 'كيف حالك') {
            await sock.sendMessage(msg.key.remoteJid, { text: 'الحمدلله بخير، كيف يمكنني مساعدتك؟' });
        }
        else {
            // رد افتراضي في حال لم يتطابق النص
            // يمكنك حذف هذا السطر إذا كنت لا تريد رداً افتراضياً
            await sock.sendMessage(msg.key.remoteJid, { text: 'أهلاً بك! لقد استلمت رسالتك.' });
        }
    });
}

// تشغيل البوت
startBot();
