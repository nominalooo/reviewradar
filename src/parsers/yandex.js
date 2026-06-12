const axios = require('axios');

// Yandex Maps unofficial JSON API for business reviews
const BASE = 'https://api-maps.yandex.ru/2.1';

async function fetchReviews(orgId) {
  // Yandex Business reviews via sprav API
  const url = `https://api.sprav.yandex.ru/yandsearch/pub/v1/reviews`;
  const params = {
    permalink: orgId,
    limit: 50,
    lang: 'ru_RU'
  };

  try {
    const { data } = await axios.get(url, {
      params,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
        'Referer': 'https://yandex.ru/maps/'
      },
      timeout: 10000
    });

    const reviews = data?.data?.reviews || [];
    return reviews.map(r => ({
      source: 'yandex',
      external_id: String(r.id || r.review_id),
      author: r.author?.name || 'Аноним',
      rating: Math.round(r.rating || 3),
      text: r.text || '',
      published_at: r.updatedTime || r.createdTime || new Date().toISOString()
    }));
  } catch (err) {
    // Fallback: scrape reviews page
    return fetchReviewsScrape(orgId);
  }
}

async function fetchReviewsScrape(orgId) {
  try {
    const url = `https://yandex.ru/maps/org/${orgId}/reviews/`;
    const { data } = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept-Language': 'ru-RU,ru;q=0.9'
      },
      timeout: 15000
    });

    // Extract JSON state from page
    const match = data.match(/"reviews":\s*(\[.*?\])\s*[,}]/s);
    if (!match) return [];

    const reviews = JSON.parse(match[1]);
    return reviews.slice(0, 20).map(r => ({
      source: 'yandex',
      external_id: String(r.id),
      author: r.author?.name || 'Аноним',
      rating: Math.round(r.rating || 3),
      text: r.text || '',
      published_at: r.createdTime || new Date().toISOString()
    }));
  } catch {
    return [];
  }
}

module.exports = { fetchReviews };
