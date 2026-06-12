const express = require('express');
const supabase = require('../../db/client');
const logger = require('../../logger');

const router = express.Router();

// Simple admin stats — protect with token in production
router.get('/stats', async (req, res) => {
  if (req.headers['x-admin-token'] !== process.env.ADMIN_TOKEN) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const [{ count: bizCount }, { count: reviewCount }, { data: recentReviews }] = await Promise.all([
      supabase.from('businesses').select('*', { count: 'exact', head: true }),
      supabase.from('reviews').select('*', { count: 'exact', head: true }),
      supabase.from('reviews')
        .select('*, businesses(name)')
        .order('created_at', { ascending: false })
        .limit(10)
    ]);

    res.json({
      businesses: bizCount,
      total_reviews: reviewCount,
      recent: recentReviews
    });
  } catch (e) {
    logger.error('Dashboard stats error', { error: e.message });
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
