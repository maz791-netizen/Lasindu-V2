// ==========================================
// LASINDU MINI - AI ENGINE
// Programmer: Mazen Al-Zubair
// ==========================================

const OpenAI = require('openai');

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// ذاكرة المحادثات المؤقتة
const conversations = new Map();

const SYSTEM_PROMPT = `
أنت المساعد الذكي لبوت LASINDU MINI.
تحدث باللغة العربية بأسلوب طبيعي وودود.
افهم معنى رسالة المستخدم قبل الرد عليها.
اجعل ردودك مناسبة لسياق المحادثة.
لا تكرر نفس الردود بلا داعٍ.
إذا كان المستخدم حزيناً، كن متعاطفاً معه.
إذا ألقى التحية، أجب بتحية مناسبة.
إذا شكرَك، اشكره بلطف.
اجعل الردود مختصرة ومفيدة.
لا تدّع أنك إنسان حقيقي.
`;

// إرسال الرسالة إلى الذكاء الاصطناعي
async function askAI(message, chatId = 'default') {
  try {
    if (!message || !message.trim()) {
      return null;
    }

    if (!process.env.OPENAI_API_KEY) {
      console.error('OPENAI_API_KEY غير موجود في ملف .env');
      return null;
    }

    if (!conversations.has(chatId)) {
      conversations.set(chatId, []);
    }

    const history = conversations.get(chatId);

    history.push({
      role: 'user',
      content: message
    });

    const response = await client.responses.create({
      model: 'gpt-4.1-mini',
      instructions: SYSTEM_PROMPT,
      input: history,
      max_output_tokens: 250
    });

    const answer = response.output_text?.trim();

    if (!answer) {
      history.pop();
      return null;
    }

    history.push({
      role: 'assistant',
      content: answer
    });

    // الاحتفاظ بآخر 10 رسائل فقط
    while (history.length > 10) {
      history.shift();
    }

    return answer;

  } catch (error) {
    console.error('AI Error:', error.message);
    return null;
  }
}

// مسح ذاكرة محادثة محددة
function clearMemory(chatId) {
  conversations.delete(chatId);
}

module.exports = {
  askAI,
  clearMemory
};
