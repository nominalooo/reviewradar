const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

async function generateReply(businessName, review) {
  const tone = review.rating >= 4 ? 'благодарный и тёплый' : 'извиняющийся и конструктивный';
  const prompt = `Ты менеджер "${businessName}". Напиши краткий ответ на отзыв клиента.

Оценка: ${review.rating}/5
Отзыв: "${review.text || '(без текста)'}"

Требования:
- Тон: ${tone}
- 2-3 предложения максимум
- Обратись к автору по имени если знаешь: ${review.author}
- Не используй шаблонные фразы типа "мы ценим ваш отзыв"
- Если негатив — признай проблему и предложи решение
- Закончи приглашением вернуться`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }]
  });

  return response.content[0].text.trim();
}

async function generateWeeklySummary(businessName, stats, topReviews) {
  const reviewsText = topReviews
    .slice(0, 5)
    .map(r => `[${r.rating}★] ${r.text || '(без текста)'}`)
    .join('\n');

  const prompt = `Сделай краткий аналитический отчёт для владельца бизнеса "${businessName}".

Статистика за неделю:
- Новых отзывов: ${stats.total}
- Средняя оценка: ${stats.avg || 'нет данных'}
- Позитивных (4-5★): ${stats.positive}
- Негативных (1-2★): ${stats.negative}

Последние отзывы:
${reviewsText || 'Нет новых отзывов'}

Напиши:
1. Одно предложение — общий итог недели
2. Что клиенты хвалят (если есть)
3. На что жалуются (если есть)
4. Один конкретный совет

Кратко, по делу, без воды.`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 400,
    messages: [{ role: 'user', content: prompt }]
  });

  return response.content[0].text.trim();
}

module.exports = { generateReply, generateWeeklySummary };
