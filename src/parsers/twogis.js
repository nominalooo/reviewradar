const axios = require('axios');

// 2GIS public API for reviews
async function fetchReviews(orgId) {
  try {
    const url = `https://public-api.reviews.2gis.com/2.0/branches/${orgId}/reviews`;
    const params = {
      limit: 50,
      sort_by: 'date_edited',
      fields: 'meta.providers,meta.branch_rating,meta.branch_reviews_count,reviews.hiding_reason',
      key: 'b2eb6db6-4f76-4a4d-91a1-a5c6bef79c3c' // public key from 2gis app
    };

    const { data } = await axios.get(url, { params, timeout: 10000 });

    const reviews = data?.reviews || [];
    return reviews.map(r => ({
      source: 'twogis',
      external_id: String(r.id),
      author: r.user?.name || 'Аноним',
      rating: Math.round(r.rating || 3),
      text: r.text || '',
      published_at: r.date_edited || r.date_created || new Date().toISOString()
    }));
  } catch (err) {
    return [];
  }
}

module.exports = { fetchReviews };
