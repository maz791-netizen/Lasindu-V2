// LASINDU MINI - Tools
// Programmer: Mazen Al-Zubair

function toolsReply(input) {
    const text = String(input || '').trim();

    if (text === '.وقت') {
        return `🕒 الوقت الآن: ${new Date().toLocaleTimeString('ar')}`;
    }

    if (text === '.تاريخ') {
        return `📅 التاريخ: ${new Date().toLocaleDateString('ar')}`;
    }

    if (text === '.مطور') {
        return '👨‍💻 المبرمج: مازن الزبير';
    }

    if (text.startsWith('.حاسبة ')) {
const expression = text.slice(7).replace(/\s/g, '');
        if (!/^[0-9+\-*/().]+$/.test(expression)) {
            return '❌ العملية غير صحيحة.';
        }

        try {
            const result = Function(
                '"use strict"; return (' + expression + ')'
            )();

            if (!Number.isFinite(result)) {
                return '❌ لا يمكن حساب هذه العملية.';
            }

            return `🧮 النتيجة: ${result}`;
        } catch {
            return '❌ تحقق من صيغة العملية.';
        }
    }

    if (text.startsWith('.نسبة ')) {
        const parts = text.split(/\s+/);
        const total = Number(parts[1]);
        const percentage = Number(parts[2]);

        if (
            parts.length !== 3 ||
            !Number.isFinite(total) ||
            !Number.isFinite(percentage)
        ) {
            return 'طريقة الاستخدام:\n.نسبة 200 15';
        }

        return `📊 النتيجة: ${total * percentage / 100}`;
    }

    if (text.startsWith('.عشوائي ')) {
        const parts = text.split(/\s+/);
        const min = Number(parts[1]);
        const max = Number(parts[2]);

        if (
            parts.length !== 3 ||
            !Number.isInteger(min) ||
            !Number.isInteger(max) ||
            min > max ||
            max - min > 1000000
        ) {
            return 'طريقة الاستخدام:\n.عشوائي 1 100';
        }

        const number = Math.floor(
            Math.random() * (max - min + 1)
        ) + min;

        return `🎲 الرقم العشوائي: ${number}`;
    }

    return null;
}

module.exports = { toolsReply };
