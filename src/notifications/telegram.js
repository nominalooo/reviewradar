const bot = require('../bot');

const STARS = { 1: '⭐', 2: '⭐⭐', 3: '⭐⭐⭐', 4: '⭐⭐⭐⭐', 5: '⭐⭐⭐⭐⭐' };
const SOURCE_LABEL = { yandex: 'Яндекс Карты', twogis: '2GIS' };

async function notifyNewReview(business, review) {
  const stars = STARS[review.rating] || '?';
  const source = SOURCE_LABEL[review.source] || review.source;
  const isNegative = review.rating <= 2;

  let text = `${isNegative ? '🚨' : '✅'} *Новый отзыв* — ${business.name}\n`;
  text += `📍 ${source} · ${stars}\n`;
  text += `👤 ${review.author || 'Аноним'}\n\n`;

  if (review.text) {
    text += `_"${review.text.slice(0, 300)}${review.text.length > 300 ? '...' : ''}"_\n\n`;
  }

  if (review.ai_reply) {
    text += `💬 *Предложенный ответ:*\n${review.ai_reply}`;
  }

  await bot.telegram.sendMessage(business.notify_telegram_id, text, {
    parse_mode: 'Markdown'
  });
}

async function sendWeeklyReport(business, stats, summary) {
  const trend = stats.avg >= 4 ? '📈' : stats.avg >= 3 ? '➡️' : '📉';

  let text = `📊 *Еженедельный отчёт* — ${business.name}\n\n`;
  text += `${trend} Средняя оценка: *${stats.avg || 'нет данных'}* / 5\n`;
  text += `📝 Отзывов за неделю: *${stats.total}*\n`;
  text += `✅ Позитивных (4-5★): ${stats.positive}\n`;
  text += `❌ Негативных (1-2★): ${stats.negative}\n\n`;
  text += `🤖 *Анализ:*\n${summary}`;

  await bot.telegram.sendMessage(business.notify_telegram_id, text, {
    parse_mode: 'Markdown'
  });
}

module.exports = { notifyNewReview, sendWeeklyReport };
