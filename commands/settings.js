// LASINDU MINI - AUTO SETTINGS
// Programmer: Mazen Al-Zubair

const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, '..', 'database');
const SETTINGS_FILE = path.join(DB_DIR, 'settings.json');

const options = {
    1: 'تفاعل الرسائل',
    2: 'التفاعل مع الحالات',
    3: 'إشعارات الحالات',
    4: 'الرد التلقائي',
    5: 'الكتابة قبل الرد',
    6: 'التسجيل الصوتي التلقائي',
    7: 'إبقاء البوت متصلاً',
    8: 'الحفظ التلقائي للإعدادات',
    9: 'قراءة الأوامر',
    10: 'الردود الصباحية',
    11: 'الردود المسائية',
    12: 'الرد على التحيات'
};

const defaults = {
    1: false,
    2: false,
    3: false,
    4: true,
    5: false,
    6: false,
    7: false,
    8: true,
    9: false,
    10: true,
    11: true,
    12: true
};

function loadSettings() {
    try {
        fs.mkdirSync(DB_DIR, { recursive: true });

        if (fs.existsSync(SETTINGS_FILE)) {
            return {
                ...defaults,
                ...JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'))
            };
        }
    } catch (error) {
        console.error('Settings load error:', error.message);
    }

    return { ...defaults };
}

let settings = loadSettings();

function saveSettings() {
    try {
        fs.mkdirSync(DB_DIR, { recursive: true });
        fs.writeFileSync(
            SETTINGS_FILE,
            JSON.stringify(settings, null, 2)
        );
        return true;
    } catch (error) {
        console.error('Settings save error:', error.message);
        return false;
    }
}

function menu() {
    let output = '╭────「 AUTO SETTINGS 」────╮\n';

    for (const [number, name] of Object.entries(options)) {
        const enabled = settings[number] ? '✅ شغال' : '❌ مطفي';
        output += `│ ${number}. ${name} : ${enabled}\n`;
    }

    output += '│\n│ 0. رجوع\n╰────────────────────────╯';
    output += '\n\n💡 أرسل رقم الميزة لتشغيلها أو إيقافها.';

    return output;
}

function toggle(number) {
    const id = Number(number);

    if (id === 0) {
        return { success: true, message: 'تم الرجوع إلى القائمة الرئيسية.' };
    }

    if (!options[id]) {
        return { success: false, message: '❌ الرقم غير صحيح.' };
    }

    settings[id] = !settings[id];

    if (settings[8] || id === 8) {
        if (!saveSettings()) {
            settings[id] = !settings[id];
            return {
                success: false,
                message: 'تعذر حفظ الإعدادات.'
            };
        }
    }

    return {
        success: true,
        message: `تم ${settings[id] ? 'تشغيل' : 'إيقاف'} ميزة: ${options[id]} ${settings[id] ? '✅' : '❌'}`
    };
}

function isEnabled(number) {
    return Boolean(settings[number]);
}

module.exports = {
    menu,
    toggle,
    isEnabled,
    getSettings: () => ({ ...settings })
};
