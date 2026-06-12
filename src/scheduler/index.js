const cron = require('node-cron');
const { getActiveBusinesses, upsertReview, getUnnotifiedReviews, markNotified, getReviewStats } = require('../db/queries');
const { fetchReviews: fetchYandex } = require('../parsers/yandex');
const { fetchReviews: fetch2gis } = require('../parsers/twogis');
const { generateReply, generateWeeklySummary } = require('../ai/reply_generator');
const { notifyNewReview, sendWeeklyReport } = require('../notifications/telegram');
const logger = require('../logger');

async function pollReviews() {
  logger.info('Polling reviews...');
  const businesses = await getActiveBusinesses();

  for (const biz of businesses) {
    const sources = [];
    if (biz.yandex_org_id) sources.push({ name: 'yandex', fn: fetchYandex, id: biz.yandex_org_id });
    if (biz.twogis_org_id) sources.push({ name: 'twogis', fn: fetch2gis, id: biz.twogis_org_id });

    for (const src of sources) {
      try {
        const reviews = await src.fn(src.id);
        for (const review of reviews) {
          const saved = await upsertReview({ ...review, business_id: biz.id });
          if (saved) {
            // Generate AI reply for reviews with text
            if (review.text && !saved.ai_reply) {
              try {
                const reply = await generateReply(biz.name, review);
                await require('../db/client')
                  .from('reviews')
                  .update({ ai_reply: reply })
                  .eq('id', saved.id);
                saved.ai_reply = reply;
              } catch (e) {
                logger.warn('AI reply failed', { id: saved.id, error: e.message });
              }
            }
          }
        }
      } catch (e) {
        logger.error(`Parser error [${src.name}] biz=${biz.id}`, { error: e.message });
      }
    }

    // Small delay between businesses to be polite to APIs
    await new Promise(r => setTimeout(r, 1000));
  }
}

async function sendNotifications() {
  const unnotified = await getUnnotifiedReviews();
  for (const review of unnotified) {
    try {
      await notifyNewReview(review.businesses, review);
      await markNotified(review.id);
    } catch (e) {
      logger.error('Notification failed', { reviewId: review.id, error: e.message });
    }
  }
}

async function sendWeeklyReports() {
  logger.info('Sending weekly reports...');
  const businesses = await getActiveBusinesses();
  const since = new Date();
  since.setDate(since.getDate() - 7);

  for (const biz of businesses) {
    try {
      const stats = await getReviewStats(biz.id, since);
      if (stats.total === 0) continue;

      const { data: recentReviews } = await require('../db/client')
        .from('reviews')
        .select('*')
        .eq('business_id', biz.id)
        .gte('published_at', since.toISOString())
        .order('rating', { ascending: true })
        .limit(5);

      const summary = await generateWeeklySummary(biz.name, stats, recentReviews || []);
      await sendWeeklyReport(biz, stats, summary);
    } catch (e) {
      logger.error('Weekly report failed', { bizId: biz.id, error: e.message });
    }
  }
}

function start() {
  // Poll for new reviews every 30 minutes
  cron.schedule('*/30 * * * *', async () => {
    try {
      await pollReviews();
      await sendNotifications();
    } catch (e) {
      logger.error('Poll cycle failed', { error: e.message });
    }
  });

  // Weekly reports every Monday at 9:00 Moscow time (UTC+3 = 06:00 UTC)
  cron.schedule('0 6 * * 1', async () => {
    try {
      await sendWeeklyReports();
    } catch (e) {
      logger.error('Weekly reports failed', { error: e.message });
    }
  });

  logger.info('Scheduler started: polling every 30min, reports every Monday 9:00 MSK');
}

module.exports = { start, pollReviews, sendWeeklyReports };
