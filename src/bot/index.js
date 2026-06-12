require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const { getBusinessByOwner, createBusiness, getReviewStats } = require('../db/queries');
const { pollReviews } = require('../scheduler/index');
const logger = require('../logger');

const bot = new Telegraf(process.env.BOT_TOKEN);

const PLANS = {
  basic: { name: 'Базовый', price: 2900, description: '1 заведение, мгновенные уведомления, AI-ответы' },
  pro: { name: 'Про', price: 4900, description: 'до 3 заведений + еженедельные отчёты + приоритет' }
};

bot.start(async (ctx) => {
  const businesses = await getBusinessByOwner(ctx.from.id).catch(() => []);

  if (businesses.length === 0) {
    return ctx.replyWithMarkdown(
      `👋 Привет! Я *ReviewRadar* — слежу за отзывами вашего бизнеса на Яндекс Картах и 2GIS.\n\n` +
      `Как только появится новый отзыв — вы получите уведомление и готовый AI-ответ.\n\n` +
      `Чтобы начать, выберите тариф:`,
      Markup.inlineKeyboard([
        [Markup.button.callback('🆓 Попробовать бесплатно (7 дней)', 'trial')],
        [Markup.button.callback('💳 Базовый — 2 900 ₽/мес', 'pay_basic')],
        [Markup.button.callback('🚀 Про — 4 900 ₽/мес', 'pay_pro')]
      ])
    );
  }

  const biz = businesses[0];
  const since = new Date(); since.setDate(since.getDate() - 7);
  const stats = await getReviewStats(biz.id, since).catch(() => ({}));

  ctx.replyWithMarkdown(
    `📊 *${biz.name}*\n\n` +
    `За последние 7 дней:\n` +
    `• Отзывов: ${stats.total || 0}\n` +
    `• Средняя оценка: ${stats.avg || '—'}\n` +
    `• Негативных: ${stats.negative || 0}\n\n` +
    `Тариф: *${biz.plan}*`,
    Markup.inlineKeyboard([
      [Markup.button.callback('🔄 Проверить сейчас', 'check_now')],
      [Markup.button.callback('➕ Добавить заведение', 'add_business')],
      [Markup.button.callback('📊 Статистика', 'stats')]
    ])
  );
});

bot.action('trial', async (ctx) => {
  await ctx.answerCbQuery();
  ctx.replyWithMarkdown(
    `✅ *Пробный период — 7 дней бесплатно*\n\n` +
    `Отправьте ссылку на ваше заведение в Яндекс Картах или 2GIS.\n\n` +
    `Пример:\n` +
    `https://yandex.ru/maps/org/название/123456789/\n` +
    `или\n` +
    `https://2gis.ru/city/firm/123456789`
  );
  ctx.session = { waitingFor: 'business_url', plan: 'trial' };
});

bot.action('pay_basic', async (ctx) => {
  await ctx.answerCbQuery();
  await sendPaymentLink(ctx, 'basic');
});

bot.action('pay_pro', async (ctx) => {
  await ctx.answerCbQuery();
  await sendPaymentLink(ctx, 'pro');
});

bot.action('check_now', async (ctx) => {
  await ctx.answerCbQuery('Проверяю отзывы...');
  await ctx.reply('🔄 Проверяю новые отзывы, подождите...');
  try {
    await pollReviews();
    await ctx.reply('✅ Готово! Если есть новые отзывы — вы уже получили уведомления.');
  } catch (e) {
    await ctx.reply('❌ Ошибка при проверке. Попробуйте позже.');
  }
});

bot.action('add_business', async (ctx) => {
  await ctx.answerCbQuery();
  ctx.replyWithMarkdown(
    `Отправьте ссылку на заведение:\n\n` +
    `• Яндекс Карты: https://yandex.ru/maps/org/.../ID/\n` +
    `• 2GIS: https://2gis.ru/city/firm/ID`
  );
});

// Handle URL messages to register a business
bot.hears(/https?:\/\/(yandex\.ru\/maps|2gis\.ru)/, async (ctx) => {
  const url = ctx.message.text;
  const telegramId = ctx.from.id;

  let source = null;
  let orgId = null;

  // Extract org ID from Yandex Maps URL
  const yandexMatch = url.match(/yandex\.ru\/maps\/org\/[^/]+\/(\d+)/);
  if (yandexMatch) {
    source = 'yandex';
    orgId = yandexMatch[1];
  }

  // Extract org ID from 2GIS URL
  const twogisMatch = url.match(/2gis\.ru\/[^/]+\/firm\/(\d+)/);
  if (twogisMatch) {
    source = 'twogis';
    orgId = twogisMatch[1];
  }

  if (!orgId) {
    return ctx.reply('Не удалось распознать ID заведения. Убедитесь что ссылка ведёт на страницу заведения.');
  }

  await ctx.reply('⏳ Регистрирую заведение...');

  const bizData = {
    owner_telegram_id: telegramId,
    notify_telegram_id: telegramId,
    name: `Заведение (${source})`,
    yandex_org_id: source === 'yandex' ? orgId : null,
    twogis_org_id: source === 'twogis' ? orgId : null,
    plan: 'trial',
    plan_expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()
  };

  try {
    await createBusiness(bizData);
    await ctx.replyWithMarkdown(
      `✅ *Заведение подключено!*\n\n` +
      `Источник: ${source === 'yandex' ? 'Яндекс Карты' : '2GIS'}\n` +
      `ID: ${orgId}\n\n` +
      `Первая проверка отзывов запущена. Уведомления придут сюда.\n\n` +
      `Пробный период: *7 дней* бесплатно.`
    );
    // Immediate first check
    pollReviews().catch(logger.error);
  } catch (e) {
    logger.error('Failed to create business', e);
    await ctx.reply('Ошибка при регистрации. Попробуйте ещё раз или напишите /start');
  }
});

async function sendPaymentLink(ctx, plan) {
  const p = PLANS[plan];
  // Payment link generation via webhook handler
  const payUrl = `${process.env.APP_URL}/pay?plan=${plan}&tg=${ctx.from.id}`;
  await ctx.replyWithMarkdown(
    `💳 *${p.name} — ${p.price} ₽/мес*\n\n${p.description}\n\n`,
    Markup.inlineKeyboard([
      [Markup.button.url('Оплатить', payUrl)]
    ])
  );
}

module.exports = bot;
