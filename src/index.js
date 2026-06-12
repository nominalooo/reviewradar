require('dotenv').config();
const express = require('express');
const bot = require('./bot');
const webhookRouter = require('./api/routes/webhook');
const dashboardRouter = require('./api/routes/dashboard');
const scheduler = require('./scheduler');
const logger = require('./logger');

const app = express();
const PORT = process.env.PORT || 8080;

app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

app.get('/payment/success', (req, res) => {
  res.send(`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8">
    <title>Оплата прошла</title>
    <style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;
    min-height:100vh;margin:0;background:#f0fdf4;text-align:center;}
    .card{background:white;padding:40px;border-radius:16px;box-shadow:0 4px 24px rgba(0,0,0,.08);max-width:400px;}
    h1{color:#16a34a;}p{color:#374151;line-height:1.6;}a{color:#16a34a;font-weight:bold;}</style>
    </head><body><div class="card">
    <h1>✅ Оплата прошла!</h1>
    <p>Тариф активирован. Мониторинг отзывов уже запущен.</p>
    <p><a href="https://t.me/${process.env.BOT_USERNAME || 'ReviewRadarBot'}">← Вернуться в Telegram</a></p>
    </div></body></html>`);
});

app.use('/', webhookRouter);
app.use('/api', dashboardRouter);

app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
});

// Start polling bot
bot.launch({ dropPendingUpdates: true });
logger.info('Bot launched in polling mode');

// Start review scheduler
scheduler.start();

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
