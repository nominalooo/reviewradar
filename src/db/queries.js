const supabase = require('./client');

async function getActiveBusinesses() {
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('is_active', true)
    .or('plan_expires_at.is.null,plan_expires_at.gt.' + new Date().toISOString());
  if (error) throw error;
  return data;
}

async function getBusinessByOwner(telegramId) {
  const { data, error } = await supabase
    .from('businesses')
    .select('*')
    .eq('owner_telegram_id', telegramId);
  if (error) throw error;
  return data;
}

async function upsertReview(review) {
  const { data, error } = await supabase
    .from('reviews')
    .upsert(review, { onConflict: 'source,external_id', ignoreDuplicates: true })
    .select()
    .single();
  if (error && error.code !== '23505') throw error;
  return data;
}

async function getUnnotifiedReviews() {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, businesses(*)')
    .eq('is_notified', false)
    .order('created_at', { ascending: true })
    .limit(50);
  if (error) throw error;
  return data;
}

async function markNotified(reviewId) {
  const { error } = await supabase
    .from('reviews')
    .update({ is_notified: true })
    .eq('id', reviewId);
  if (error) throw error;
}

async function createBusiness(data) {
  const { data: business, error } = await supabase
    .from('businesses')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  return business;
}

async function getReviewStats(businessId, since) {
  const { data, error } = await supabase
    .from('reviews')
    .select('rating')
    .eq('business_id', businessId)
    .gte('published_at', since.toISOString());
  if (error) throw error;
  const total = data.length;
  const avg = total ? (data.reduce((s, r) => s + r.rating, 0) / total).toFixed(2) : null;
  const positive = data.filter(r => r.rating >= 4).length;
  const negative = data.filter(r => r.rating <= 2).length;
  return { total, avg, positive, negative };
}

async function createPayment(data) {
  const { data: payment, error } = await supabase
    .from('payments')
    .insert(data)
    .select()
    .single();
  if (error) throw error;
  return payment;
}

async function updatePaymentStatus(yookassaId, status) {
  const { data, error } = await supabase
    .from('payments')
    .update({ status })
    .eq('yookassa_payment_id', yookassaId)
    .select('*, businesses(*)')
    .single();
  if (error) throw error;
  return data;
}

async function activatePlan(businessId, plan, months = 1) {
  const expires = new Date();
  expires.setMonth(expires.getMonth() + months);
  const { error } = await supabase
    .from('businesses')
    .update({ plan, plan_expires_at: expires.toISOString() })
    .eq('id', businessId);
  if (error) throw error;
}

module.exports = {
  getActiveBusinesses,
  getBusinessByOwner,
  upsertReview,
  getUnnotifiedReviews,
  markNotified,
  createBusiness,
  getReviewStats,
  createPayment,
  updatePaymentStatus,
  activatePlan
};
