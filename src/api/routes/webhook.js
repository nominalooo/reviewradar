const express = require('express');
const axios = require('axios');
const { createPayment, updatePaymentStatus, activatePlan } = require('../../db/queries');
const bot = require('../../bot');
const logger = require('../../logger');

const router = express.Router();
router.use(express.json());

// Redirect to YooKassa payment page
router.get('/pay', async (req, res) => {
  const { plan, tg } = req.query;
  const prices = { basic: 2900, pro: 4900 };
  const amount = prices[plan];
  if (!amount) return res.status(400).send('Invalid plan');

  try {
    const { v4: uuidv4 } = require('uuid');
    const idempotenceKey = uuidv4();

    const { data } = await axios.post(
      'https://api.yookassa.ru/v3/payments',
      {
        amount: { value: String(amount) + '.00', currency: 'RUB' },
        confirmation: {
          type: 'redirect',
          return_url: `${process.env.APP_URL}/payment/success`
        },
        capture: true,
        description: `ReviewRadar ${plan} — Telegram ${tg}`,
        metadata: { plan, telegram_id: tg }
      },
      {
        auth: {
          username: process.env.YOOKASSA_SHOP_ID,
          password: process.env.YOOKASSA_SECRET_KEY
        },
        headers: { 'Idempotence-Key': idempotenceKey }
      }
    );

    // Save pending payment
    await createPayment({
      yookassa_payment_id: data.id,
      amount,
      plan,
      status: 'pending',
      business_id: null // will be linked on success
    });

    res.redirect(data.confirmation.confirmation_url);
  } catch (e) {
    logger.error('Payment creation failed', { error: e.message });
    res.status(500).send('Ошибка создания платежа. Попробуйте позже.');
  }
});

// YooKassa webhook
router.post('/yookassa', async (req, res) => {
  const event = req.body;
  if (event.type !== 'payment.succeeded') return res.sendStatus(200);

  const payment = event.object;
  const { plan, telegram_id } = payment.metadata || {};

  try {
    const saved = await updatePaymentStatus(payment.id, 'succeeded');

    if (telegram_id && plan) {
      // Find or create business for this user and activate plan
      const { getBusinessByOwner } = require('../../db/queries');
      const businesses = await getBusinessByOwner(Number(telegram_id));

      if (businesses.length > 0) {
        await activatePlan(businesses[0].id, plan, 1);
      }

      await bot.telegram.sendMessage(
        telegram_id,
        `✅ Оплата прошла! Тариф *${plan}* активирован на 1 месяц.\n\nНачинаю мониторинг ваших заведений.`,
        { parse_mode: 'Markdown' }
      );
    }

    res.sendStatus(200);
  } catch (e) {
    logger.error('Webhook processing failed', { error: e.message });
    res.sendStatus(500);
  }
});

module.exports = router;
