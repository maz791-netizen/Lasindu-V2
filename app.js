const { default: makeWASocket, useMultiFileAuthState, delay, DisconnectReason, fetchLatestWaWebVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');

// إعداد السجل (Logger) لإخفاء الرسائل المزعجة
const logger = pino({ level: 'silent' });

async function startBot() {
    // 1. جلب أحدث إصدار من واتساب ويب (إصلاح مشكلة التعليق)
    const { version, isLatest } = await fetchLatestWaWebVersion();
    console.log(`استخدام إصدار واتساب ويب: ${version.join('.')}, هل هو الأحدث: ${isLatest}`);

    // 2. إعداد حالة المصادقة
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');

    // 3. إنشاء اتصال واتساب
    const sock = makeWASocket({
        version,
        logger,
        auth: state,
        printQRInTerminal: false, // نستخدم رمز الاقتران
        browser: ["Ubuntu", "Chrome", "20.0.04"], 
    });

    // 4. تحديث ملفات الجلسة عند أي تغيير
    sock.ev.on('creds.update', saveCreds);

    // 5. طلب رمز الاقتران إذا لم تكن الجلسة مسجلة
    if (!sock.authState.creds.registered) {
        // ⚠️⚠️ قم بتغيير هذا الرقم إلى رقم هاتفك مع رمز الدولة (بدون + وبدون أصفار) ⚠️⚠️
        const phoneNumber = '967xxxxxxxxx'; 
        
        await delay(3000); 
        
        try {
            const code = await sock.requestPairingCode(phoneNumber);
            console.log(`\n=========================================`);
            console.log(`🔑 رمز الاقتران الخاص بك هو: ${code}`);
            console.log(`⏳ يرجى إدخاله في واتساب فوراً.`);
            console.log(`=========================================\n`);
            
            // إبقاء العملية حية لمدة 3 دقائق لضمان عدم إغلاقها أثناء الإدخال
            await delay(180000); 
        } catch (error) {
            console.error('خطأ أثناء طلب رمز الاقتران:', error);
        }
    }

    // 6. معالجة الأخطاء وإعادة الاتصال
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;

        if (connection === 'close') {
            const statusCode = lastDisconnect?.error?.output?.statusCode;
            
            // 💡 معالجة رمز 515 (إعادة التشغيل المطلوبة بعد الاقتران الناجح)
            if (statusCode === 515) {
                console.log('✅ تم الاقتران بنجاح! جاري إعادة تشغيل البوت لتفعيل الجلسة...');
                process.exit(0); // إغلاق العملية ليقوم Railway بإعادة تشغيلها تلقائياً
            }

            // معالجة تسجيل الخروج
            if (statusCode === DisconnectReason.loggedOut) {
                console.log('❌ تم تسجيل الخروج. يرجى حذف مجلد auth_info وإعادة التشغيل.');
                process.exit(1); 
            }

            // إعادة الاتصال في حالات أخرى (مع تأخير 5 ثوانٍ لتجنب Conflict)
            console.log(`انقطع الاتصال (رمز: ${statusCode}). جاري إعادة المحاولة بعد 5 ثوانٍ...`);
            setTimeout(() => startBot(), 5000); 

        } else if (connection === 'open') {
            console.log('✅ تم الاتصال بنجاح! البوت الآن متصل وجاهز لاستقبال الرسائل.');
        }
    });

    // 7. استقبال الرسائل والردود التلقائية
    sock.ev.on('messages.upsert', async (m) => {
        const msg = m.messages[0];
        
        if (!msg.message) return;

        const text = msg.message.conversation || msg.message.extendedTextMessage?.text;
        
        // منع البوت من الرد على رسائله الخاصة (لمنع التكرار)
        if (msg.key.fromMe) return;

        console.log(`📩 رسالة واردة من ${msg.key.remoteJid}: ${text}`);

        // الردود التلقائية (يمكنك تعديلها كما تشاء)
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
            await sock.sendMessage(msg.key.remoteJid, { text: 'أهلاً بك! لقد استلمت رسالتك.' });
        }
    });
}

// تشغيل البوت
startBot();
