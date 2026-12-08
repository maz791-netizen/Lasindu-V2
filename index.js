/*
╔══════════════════════════════════════╗
║        LASINDU MINI BOT V32.0        ║
║        Programmer: Mazen Al-Zubair  ║
║        المبرمج: مازن الزبير         ║
║        جميع الحقوق محفوظة           ║
╚══════════════════════════════════════╝
*/

require('dotenv').config();
const fs = require('fs');
const http = require('http');
const axios = require('axios');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, Browsers } = require('@whiskeysockets/baileys');

const PORT = process.env.PORT || 8080;
// 🌟 تم وضع الرقم الآخر هنا (لكن يفضل قراءته من Railway)
const PHONE_NUMBER = "967783677002"; 
const OWNER_NUMBER = "967783677002";
const OPENROUTER_API_KEY = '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';

const SESSION_DIR = './session';
const ABSENCE_FILE = './absence-data.json';

let sock;
let absenceMode = false;
const processedMessages = new Set();
const absenceReplied = new Set();
const activeRiddles = new Map();

const randomReply = (list) => list[Math.floor(Math.random() * list.length)];
const isOwner = (jid) => {
    const number = String(jid || '').split('@')[0].split(':')[0];
    return OWNER_NUMBER && number === OWNER_NUMBER;
};

function loadAbsenceData() {
    try {
        if (fs.existsSync(ABSENCE_FILE)) {
            const data = JSON.parse(fs.readFileSync(ABSENCE_FILE, 'utf8'));
            absenceMode = Boolean(data.absenceMode);
        }
    } catch (e) {}
}
function saveAbsenceData() {
    try { fs.writeFileSync(ABSENCE_FILE, JSON.stringify({ absenceMode }, null, 2)); } catch (e) {}
}
loadAbsenceData();

// 🌟 أسماء للزواج
const girlNames = ["سارة", "فاطمة", "ليلى", "نورة", "هند", "مريم", "زينب", "خديجة", "أمل", "رنا", "جنى", "لينا", "دانة", "شهد"];
const fatherNames = ["عبدالله", "أحمد", "محمد", "علي", "عمر", "خالد", "سعيد", "يوسف", "إبراهيم", "حسن", "حسين", "عبدالعزيز"];

// 🌟 الألغاز (20 لغز)
const riddlesList = [
    { q: "ما هو الشيء الذي كلما زاد نقص؟", a: "العمر" },
    { q: "ما هو الشيء الذي يكتب ولا يقرأ؟", a: "القلم" },
    { q: "ما هو الشيء الذي له أسنان ولا يعض؟", a: "المشط" },
    { q: "ما هو الشيء الذي يسمع بلا أذن ويتكلم بلا لسان؟", a: "الهاتف" },
    { q: "ما هو الشيء الذي يذهب ولا يعود؟", a: "الوقت" },
    { q: "ما هو الشيء الذي يقرصك ولا تراه؟", a: "الجوع" },
    { q: "ما هو الشيء الذي ينام ولا يستيقظ؟", a: "الميت" },
    { q: "ما هو الشيء الذي يطير بلا جناح؟", a: "السحاب" },
    { q: "ما هو الشيء الذي يبكي بلا عيون؟", a: "السحاب" },
    { q: "ما هو الشيء الذي يخترق الزجاج ولا يكسره؟", a: "الضوء" },
    { q: "ما هو الشيء الذي إذا دخل الماء لم يبتل؟", a: "الضوء" },
    { q: "ما هو الشيء الذي كلما أخذت منه كبر؟", a: "الحفرة" },
    { q: "ما هو الشيء الذي يرفع أثقال ولا يقدر يرفع مسمار؟", a: "البحر" },
    { q: "ما هو الشيء الذي له رأس ولا عين له؟", a: "الدبوس" },
    { q: "ما هو الشيء الذي يتكلم جميع اللغات؟", a: "صدى الصوت" },
    { q: "ما هو الشيء الذي يمتلك أوراقاً وليس شجرة؟", a: "الكتاب" },
    { q: "ما هو الشيء الذي يوجد في وسط باريس؟", a: "حرف الراء" },
    { q: "ما هو الشيء الذي يغسل وجهه ولا يمشط شعره؟", a: "القط" },
    { q: "ما هو الشيء الذي يكسو الناس وهو عريان؟", a: "الإبرة" },
    { q: "ما هو الشيء الذي يسمع بلا أذن ويتكلم بلا لسان؟", a: "الهاتف" }
];

// 🌟 الردود التلقائية الشاملة
const botReplies = {
    islamic: ["سبحان الله وبحمده 🤍", "الله أكبر 🌹", "لا إله إلا الله 🤲", "أستغفر الله العظيم 🤍", "الحمدلله على كل حال 🙏", "الله يفرج همك 🌹", "اللهم صل على محمد ﷺ", "تبارك الله 🤍", "لا حول ولا قوة إلا بالله 🌹", "الله يسعدك 🤲"],
    love: ["يا سلام على الكلام الجميل 🤍", "الله يديم المحبة ❤️", "تدلل يا غالي 🌹", "لبيه يا صاحب القلب الطيب ❤️", "عيونك الحلوة يا ذوق 😍", "قلبك بخير 🤍", "فداك الكلام الحلو ❤️", "أنت أغلى من الروح 🌹", "حبك في قلبي 💖", "كل عام وأنت حبيبي ❤️", "وجودك يسعدني 🌹", "كلامك عسل 🍯", "أنت نبضي وحياتي 💓", "أحبك حب ما ينوصف ❤️", "عيوني فداك 🌹", "قلبي لك وحدك 💖", "يا زين أيامك معي ❤️", "أنت السعادة كلها 🌹", "ما أحلاك 💖", "روحي تفداك ❤️"],
    jokes: ["مرة واحد اشترى سرير، نام عليه بالتقسيط 😂", "واحد سأل الكمبيوتر: ليش زعلان؟ قال عندي مشاكل في الذاكرة 🤣", "واحد دخل اختبار ذكاء، خرج يسأل عن النتيجة 😂", "قالوا للبخيل: لو عندك مليون دولار شو تعمل؟ قال: أعدهم للتأكد أنهم مليون 😂", "مرة واحد غبي سأل صاحبه: هل تعرف أين يذهب الضوء عندما ينطفئ؟ قاله: يذهب إلى غرفة أخرى 😂", "واحد راح للطبيب قاله: يا دكتور كل ما آكل موز يطلع لي في راسي! قاله: جرب تاكله من فمك 🤣", "مرة واحد بخل اشترى كفن حاله، ومسح به الأرض 😂", "واحد قال لصاحبه: أنا بحلم إني بحلم! قاله: قوم نام أحسن لك 🤣", "مرة واحد اشترى كتاب 'كيف تصبح غنياً'... دفعه لصاحبه وقاله اقرأه وردلي هو 😂", "واحد غبي ركب سيارة، قعد يدور المفتاح في الراديو 😂", "مرة واحد راح للبحر، غرق. صاحبه قال: أكيد نسى ياخذ نفس عميق قبل ما يدخل 🤣", "واحد وقع من الطابق العشرين، قالوا له شو شعورك؟ قال: لسى ما وصلت الأرض 😂", "مرة واحد كان يمشي، صدمه فيل. قال: الحمدلله جت سليمة 🤣", "واحد سأل صاحبه: شو أسرع شيء في العالم؟ قاله: فكرتك السيئة توصل قبل ما تكملها 😂", "مرة واحد غبي حط منبه الساعة 6 الصبح عشان يصحى 7 😂", "واحد قال لزوجته: لو خسرتكِ، والله ما أعرف شو أعمل! قالت له: ولا يهمك، أنا بنفسي بساعدك تدور غيري 🤣", "مرة واحد بخل، عنده مريض. دكتور قاله: لازم تعطيه دواء كل 6 ساعات. قاله: طيب أعطيه كل 12 ساعة وأضاعف الجرعة! 😂", "واحد سأل: ليش الغبي يفتح فمه وهو يفكر؟ قاله: عشان يدخل الهوا للمخ 🤣", "مرة واحد بيقول لأمه: أنا بحب بنت الجيران. قالت له: يا ابني، هي أختك! قال: طيب بحب بنت خالتها. قالت: هي كمان أختك! قال: يا الله، شو هالعائلة الكبيرة 🤣", "واحد قدم على وظيفة قالوا له: عندك خبرة؟ قال: لا، بس عندي رغبة في التعلم. قالوا: حلو، اتعلم وارجع 🤣"],
    thoughts: ["لا تيأس، فبعد العسر يسراً 🌹", "ابتسم، فالحياة أجمل بابتسامتك ✨", "من جد وجد ومن زرع حصد 🤍", "السعادة قرار، فاختر أن تكون سعيداً 😊", "الحياة قصيرة، عشها بفرح 🌈", "لا تحزن على ما فات، فالقادم أجمل 💖", "الأمل هو سر النجاح 🌟", "كن أنت التغيير الذي تريد رؤيته في العالم 🌍", "الصبر مفتاح الفرج 🔑", "العقل السليم في الجسم السليم 💪", "العلم نور والجهل ظلام 📚", "لا تقارن نفسك بأحد، فأنت فريد من نوعك ✨", "النجاح يأتي لمن يجتهد 💯", "الحب هو أجمل ما في الحياة ❤️", "الصداقة كنز لا يفنى 🤝", "الوقت كالسيف إن لم تقطعه قطعك ⏳", "اجعل من كل يوم قصة نجاح 📖", "لا شيء مستحيل مع الإصرار والعزيمة 💪", "التفاؤل يجعلك ترى النور وسط الظلام 💡", "الرضا هو مفتاح السعادة 🤍"],
    friendship: ["الصديق الحقيقي هو من يكون معك في الشدة قبل الفرح 🤍", "الصداقة نعمة، حافظ عليها 🌹", "الأصدقاء هم العائلة التي نختارها ❤️", "صديقك من صدقك، لا من وعدك 💖", "لا شيء يضاهي دفء الصداقة 🌻", "الصديق وقت الضيق 🫂", "خير الأصدقاء من يذكرك بالخير 🤍", "الصداقة كالشجرة، تحتاج للرعاية لتنمو 🌳", "مع الأصدقاء، كل الأوقات حلوة ✨", "الصداقة الحقيقية لا تنتهي أبداً ♾️", "صديقي هو سر سعادتي 💫", "الأصدقاء نجوم في سماء الحياة 🌟", "من وجد صديقاً وفياً، فقد وجد كنزاً 💎", "الصداقة هي أجمل حب 🤍", "أجمل الذكريات هي التي نصنعها مع الأصدقاء 📸"],
    marriage: [
        `تم زواجك بـ ${randomReply(girlNames)} بنت ${randomReply(fatherNames)}! يرجى الحرص عليها، تراها عصبية 😂💍`,
        `ألف مبروك! لقد تزوجت ${randomReply(girlNames)} بنت ${randomReply(fatherNames)}. بس من سيدفع المهر؟ لا تحلم أدفع عنك 🤣💸`,
        `زواج؟ تم عقد قرانك بـ ${randomReply(girlNames)} بنت ${randomReply(fatherNames)}! بس تأكد، الحرمة ما تمزح 😂❤️`,
        `مبروك الزواج! لقد اخترنا لك ${randomReply(girlNames)} بنت ${randomReply(fatherNames)}. بس لا تنسى تعزمنا 😂🎉`,
        "خطوبة؟ ألف مبروك! جهزوا الشبكة، والله يتمم على خير 💍🎉", "خطوبة في واتساب؟ فخم! بس لا تتسرع، العجلة تجيب الندم 😂💎", "عقبال الفرح الكبير! ومنتظرين العزيمة، جهز الفلوس 🤣", "مبروك الخطوبة! بس ترا البوت ما يحضر الأعراس، يرسل كرتون 😂", "عقد؟ أي عقد؟ أنا البوت مو محامي 😂📜", "توقيع عقد؟ رح أحتاج محامي يراجع الشروط، وأنا ما أدفع 🤣", "عقد زواج ولا عقد عمل؟ المهم لا توقع على شيء بدون ما تقرأه 😜", "طلاق؟ الله يعينك، راحت عليك! 😂💔", "لا لا، لا تتعجل! بس إذا أصررت، أنا البوت مو محكمة شرعية 🤣", "الطلاق صعب، بس على الأقل ما رح تتحمل مصاريفها بعد اليوم 😜💸", "أستغفر الله، ليش كل هذا؟ ارجعوا لبعض أحسن لك 😂", "تم تسجيل الطلاق! بس ترا ما رح أرجع لك المهر 🤣"
    ],
    brothers: ["الأخ سند في الحياة 🤍", "أخي هو ظهري، لا أخاف من شيء 🌹", "أخي الغالي، وجودك نور ❤️", "الأخوة رابط لا ينكسر أبداً 💪", "أحبك يا أخي، أنت قدوتي 🫂", "أخي هو صديقي قبل أن يكون أخي 🤝", "أخي، أنت الأغلى ✨", "من ليس له أخ، ليس له ظهر 🌿", "الأخوة أمان وملاذ 🌼", "أخي، أنت كنزي 💎", "أخي، دمت لي فخراً 🤍", "اللهم احفظ أخي 🌹", "أخي، أنت فخر عائلتنا 👑", "أخي، وجودك يخفف الأوجاع 🌻", "الأخ الحقيقي هو من يحبك دون مقابل ❤️", "أخي، لن أنسى فضلك 🤍", "أخي، أنت قدوتي في الحياة ✨", "الأخوة نعمة من الله 🌸", "أخي، أنت سندي بعد الله 🤲", "أخي، أحبك في الله 🫂"],
    parents: ["أمي هي الجنة، اللهم ارحمها 🤍", "أبي هو قدوتي، الله يحفظه 🌹", "أمي، أنت نور حياتي ❤️", "أبي، أنت سندي 💪", "رضا الوالدين من رضا الله 🤲", "أمي، لا شيء يعوضك 🌸", "أبي، وجودك أمان 🫂", "أمي، أدعو لك في كل سجدة 🌙", "أبي، أنت بطلي 👑", "أمي، حبك في قلبي ❤️", "أبي، كلامك نور لي ✨", "أمي، أنت أطهر قلب 🤍", "أبي، شكراً لكل ما فعلته 🌹", "أمي، أنت رفيقة دربي 🌺", "أبي، أنت فخر عائلتنا 👑", "أمي، أنت النعمة التي لا تقدر بثمن 💎", "أبي، الله يطول بعمرك 🌿", "أمي، أنت قدوتي في الصبر 🌼", "أبي، حبك في قلبي كبير ❤️", "أمي، لا تنسيني من دعائك 🤲"],
    hope: ["لا تيأس، فالأمل موجود دائماً ✨", "بعد كل عسر يسر، وبعد كل ليل فجر 🌅", "كن متفائلاً، فالحياة جميلة 🌸", "الأمل يحيي القلوب الميتة 🤍", "ابتسم، فالقادم أفضل 🌹", "لا تنظر للخلف، فأنت تسير للأمام 💪", "أجمل الأيام لم تأت بعد ❤️", "ثق بالله، فكل شيء سيكون بخير 🤲", "الأمل هو التنفس الثاني للحياة 🌿", "كن قوياً، فأنت تستطيع 💪", "لا تدع اليأس يتسلل إلى قلبك 🛡️", "تفاءل بالخير تجده 🌟", "الحياة تستحق المحاولة 🌈", "الأمل شعاع نور في الظلام 🔦", "لا شيء يدوم، لا الحزن ولا الفرح 🌧️", "ابتسم لكل يوم جديد 😊", "أمل في الله، فهو لا يخيب أبداً 🤍", "النجاح يأتي من رحم المعاناة 💎", "تفاءلوا بالخير تجدوه 🌸", "غداً أجمل بإذن الله ✨"],
    friday: ["جمعة مباركة 🌹", "اللهم صل وسلم على نبينا محمد ﷺ", "جمعة طيبة، جعلها الله سعادة 🤍", "لا تنسوا الدعاء لبعضكم 🤲", "تقبل الله منا ومنكم صالح الأعمال 🤲", "أجمل ما في الجمعة هو الدعاء 🤍", "اللهم اغفر لنا ذنوبنا 🤲", "جمعتنا مباركة إن شاء الله 🌹", "ساعة استجابة، لا تنسونا من الدعاء 🤲", "يوم الجمعة هو عيدنا 🤍", "اللهم اجعل جمعتنا هذه مغفرة ورحمة 🤲", "تقبل الله صيامكم وقيامكم 🌹", "اللهم بلغنا ما نتمنى 🤲", "جمعة سعيدة عليكم ✨", "اللهم ارحم موتانا 🤲", "اللهم اشف مرضانا 🤲", "اللهم فرج همومنا 🤲", "اللهم استجب لدعائنا 🤲", "جمعة مباركة على الجميع 🌹", "اللهم صل على محمد ﷺ"],
    morning: ["صباح الورد والسرور ☀️", "صباحك سكر يا عسل 🍯", "صباحك فل وياسمين ✨"],
    evening: ["مساء الورد والهدوء 🌙", "مساءك نور وسرور ✨", "مساءك فل وكادي 🦋"],
    howAreYou: ["الحمدلله بخير دامك بخير ❤️", "بخير ما دام الكلام الجميل موجود 😄", "تمام وأنت كيفك؟ 🤍"],
    tired: ["لا تعبت يا غالي، ارتاح شوي 🤍", "الله يعينك ويقويك، خذ نفس عميق 🌹"],
    sad: ["لا تزعل، الدنيا ما تسوى 🤍", "ابتسم، الفرج قريب ✨"],
    happy: ["دوم الفرحة يا رب 🎉", "الحمدلله، الله يديمها عليك ❤️"],
    thanks: ["العفو، يسعدنا خدمتك 🤍", "لا شكر على واجب 🌷"],
    mazen: ["يا هلا ومرحبا بمازن، صاحب البوت الأسطوري! أمرك تدلل 👑", "تفضل يا مازن، أخوك المبرمج تحت خدمتك 🤍✨"],
    sleep: ["نمت؟ يا بختك! أنا البوت ما أنام، أراقبك 24 ساعة 😂👀", "نوم العوافي يا غالي 💤🌙", "تصبح على خير، لا تنسى تحلم فيني 😜💭", "لا أستطيع النوم، لأن عقلي جالس يفكر فيك يا حلو 😍🌙"],
    whoAreYou: ["أنا LASINDU MINI، البوت الأسطوري الذي صنعه مازن الزبير 👑", "أنا مساعدك الإلكتروني، صممني المبرمج مازن 🤖"],
    whoMadeYou: ["صممني وطورني المبرمج مازن الزبير 👑", "أنا من صنع المبرمج مازن الزبير 🤖"],
    hello: ["ألو؟ مين معي؟ 😂", "هلا والله، نورت ✨", "أهلاً وسهلاً 🌹"],
    whereAreYou: ["موجود، بس كنت أبحث عن نفسي 😂", "هنا، لا تشغل فريق البحث 🤣"],
    whoWithMe: ["أنا معك دايماً، بس أنت اللي تغيب 🤍", "معك البوت الأسطوري، لا تخاف 👑"]
};

// 🌟 الإيموجيات
const emojiReplies = {
    '😀': ['ضحكة حلوة 😀', 'هشاشة وفرحة 😀'], '😂': ['ضحكتك تفتح النفس 😂', 'الله يبعد عنك الحزن 😂'], '🤣': ['دوم هالضحكة 🤣', 'ضحكتك من القلب 😂'], '😊': ['ابتسامتك حلوة 😊', 'نورت المكان بابتسامتك ✨'], '😡': ['غاضب جداً 😡', 'هدي شوي 😡'], '🤬': ['أعوذ بالله 🤬', 'لا تسب 😂'],
    '❤️': ['قلبي معك ❤️', 'الحب كله لك ❤️'], '💖': ['قلوب وردية لك 💖', 'حبك في قلبي 💖'], '💔': ['لا تزعل، القلب يتصلح 💔', 'الله يجبر بخاطرك 🤍'], '💋': ['بوسة على الخد 💋', 'قبلة على الجبين 💋'], '🌹': ['وردة لشخص يستاهل 🌹', 'يا زين الورد 🌹']
};

function findReply(text) {
    const msg = text.toLowerCase().trim();
    
    // 1. الإيموجيات
    for (const [emoji, replies] of Object.entries(emojiReplies)) {
        if (text.includes(emoji)) return randomReply(replies);
    }

    // 2. الأوامر (بدون نقطة أو مع نقطة)
    if (msg.includes('زواج') || msg.includes('خطوبة') || msg.includes('خطوبه') || msg.includes('طلاق') || msg.includes('عقد')) return randomReply(botReplies.marriage);
    if (msg.includes('نكتة') || msg.includes('نكته')) return randomReply(botReplies.jokes);
    if (msg.includes('لغز')) {
        const riddle = randomReply(riddlesList);
        return `🧠 *لغز:* ${riddle.q}\n\n_أرسل إجابتك الآن._`;
    }
    
    if (msg.includes('خاطرة') || msg.includes('خواطر') || msg.includes('عبارات')) return randomReply(botReplies.thoughts);
    if (msg.includes('إسلامية') || msg.includes('اسلامية') || msg.includes('دين')) return randomReply(botReplies.islamic);
    if (msg.includes('حب') || msg.includes('رومانسية') || msg.includes('رومانسيه')) return randomReply(botReplies.love);
    if (msg.includes('صداقة') || msg.includes('صداقه')) return randomReply(botReplies.friendship);
    if (msg.includes('إخوة') || msg.includes('اخوه') || msg.includes('أخي')) return randomReply(botReplies.brothers);
    if (msg.includes('أم') || msg.includes('اب') || msg.includes('والد')) return randomReply(botReplies.parents);
    if (msg.includes('أمل') || msg.includes('تفاؤل')) return randomReply(botReplies.hope);
    if (msg.includes('جمعة')) return randomReply(botReplies.friday);

    // 3. التعريف
    if (msg.includes('من انت') || msg.includes('من أنت')) return randomReply(botReplies.whoAreYou);
    if (msg.includes('من صنعك') || msg.includes('من طورك') || msg.includes('من صممك')) return randomReply(botReplies.whoMadeYou);
    if (msg.includes('الو') || msg.includes('ألو')) return randomReply(botReplies.hello);
    if (msg.includes('وينك')) return randomReply(botReplies.whereAreYou);
    if (msg.includes('من معي')) return randomReply(botReplies.whoWithMe);

    // 4. التحيات
    if (msg.includes('صباح الخير') || msg.includes('صباحو')) return randomReply(botReplies.morning);
    if (msg.includes('مساء الخير') || msg.includes('مساء النور')) return randomReply(botReplies.evening);
    if (msg.includes('السلام عليكم') || msg.includes('سلام عليكم')) return 'وعليكم السلام ورحمة الله وبركاته 🌹';
    if (msg.includes('هلا') || msg.includes('مرحبا')) return 'أهلاً وسهلاً 🌹';
    
    // 5. الكلمات العامة
    if (msg.includes('كيفك') || msg.includes('كيف حالك') || msg.includes('اخبارك')) return randomReply(botReplies.howAreYou);
    if (msg.includes('تعبان') || msg.includes('تعبت')) return randomReply(botReplies.tired);
    if (msg.includes('زعلان') || msg.includes('حزين')) return randomReply(botReplies.sad);
    if (msg.includes('فرحان') || msg.includes('مبسوط')) return randomReply(botReplies.happy);
    if (msg.includes('شكرا') || msg.includes('مشكور')) return randomReply(botReplies.thanks);
    if (msg.includes('مازن')) return randomReply(botReplies.mazen);

    // 6. النوم والوداع
    if (msg.includes('تصبح على خير') || msg.includes('نمت') || msg.includes('نوم') || msg.includes('باي') || msg.includes('مع السلامة')) {
        return randomReply(botReplies.sleep);
    }
    
    // 7. كلمات الحب
    if (msg.includes('أحبك') || msg.includes('حبيبي') || msg.includes('حبيبتي') || msg.includes('حياتي') || msg.includes('يا عمري') || msg.includes('يا روحي') || msg.includes('يا قلبي') || msg.includes('يا عيوني') || msg.includes('أعشقك') || msg.includes('أهواك') || msg.includes('يا عسل') || msg.includes('يا حلو') || msg.includes('يا كبدي') || msg.includes('يانخسب')) {
        return randomReply(botReplies.love);
    }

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
    if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY === '') return 'ميزة الذكاء الاصطناعي غير مفعلة.';
    try {
        const response = await axios.post('https://openrouter.ai/api/v1/chat/completions', {
            model: 'google/gemini-2.0-flash-001',
            messages: [{ role: 'system', content: 'أنت مساعد عربي مهذب.' }, { role: 'user', content: question }],
        }, { headers: { Authorization: `Bearer ${OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' } });
        return response.data.choices[0].message.content;
    } catch (error) { 
        console.log('❌ خطأ AI:', error.response ? error.response.data : error.message);
        return 'تعذر الاتصال بالذكاء الاصطناعي.'; 
    }
}

// ==========================================
// تنفيذ الأوامر
// ==========================================
async function handleCommand(text, jid) {
    const command = text.trim().toLowerCase();

    if (command === '.غياب' || command === '.حضور' || command === 'غياب' || command === 'حضور') {
        if (!isOwner(jid)) return sock.sendMessage(jid, { text: 'هذا الأمر للمالك فقط.' });
        absenceMode = (command.includes('غياب'));
        absenceReplied.clear();
        saveAbsenceData();
        await sock.sendMessage(jid, { text: absenceMode ? '✅ تم تفعيل وضع الغياب.' : '✅ تم إيقاف وضع الغياب.' });
        return true;
    }

    if (command === '.القائمة' || command === '.menu' || command === 'القائمة' || command === 'menu') { await sock.sendMessage(jid, { text: mainMenu() }); return true; }
    
    if (command.startsWith('.ai ') || command.startsWith('.ذكاء ') || command.startsWith('ai ') || command.startsWith('ذكاء ')) {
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
        
        if (connection === 'connecting' && !state.creds.registered && PHONE_NUMBER) {
            try {
                const code = await sock.requestPairingCode(PHONE_NUMBER);
                console.log(`🔑 رمز الاقتران: ${code}`);
            } catch (error) {}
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

                if (activeRiddles.has(jid)) {
                    const currentRiddle = activeRiddles.get(jid);
                    if (text.toLowerCase().trim() === currentRiddle.a.toLowerCase()) {
                        activeRiddles.delete(jid); 
                        await sock.sendMessage(jid, { text: `🎉 *أحسنت يا حلوو 🤍✨*` });
                        continue;
                    } else {
                        if (!text.startsWith('.') && !text.includes('لغز')) {
                            activeRiddles.delete(jid);
                            await sock.sendMessage(jid, { text: `❌ *الاجابة غلط يا غبي🐒👌🏻*\nالإجابة الصحيحة هي: *${currentRiddle.a}*` });
                            continue;
                        }
                    }
                }

                if (await handleCommand(text, jid)) continue;

                if (absenceMode && !isOwner(jid)) {
                    if (!absenceReplied.has(jid)) {
                        absenceReplied.add(jid);
                        await sock.sendMessage(jid, { 
                            text: `╭━━〔 🌹 〕━━╮\nأهلاً بك،\nمازن مشغول حالياً أو غير متصل 📴\nلكن رسالتك وصلت وسيراها فور عودته.\nنشكر لك تواصلك وتفهمك 🤍\n╰━━〔 👑 〕━━╯` 
                        });
                    }
                    continue;
                }

                const autoReply = findReply(text);
                if (autoReply) await sock.sendMessage(jid, { text: autoReply });

            } catch (error) {}
        }
    });
}

http.createServer((req, res) => { res.end('ALIVE'); }).listen(PORT);
startBot();
