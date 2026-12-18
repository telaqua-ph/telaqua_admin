/**
 * Domain API methods used by pages.
 * Backed by VITE_API_URL via services/http.js (Hostinger).
 * Products remain local until a products API is available.
 */

import {
  apiRequest,
  clearAuthSession,
  getStoredAdmin,
  getToken,
  isAuthenticated,
  setAuthSession,
  setStoredAdmin,
  API_BASE_URL,
} from './http';
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  PAYMENT_METHODS,
} from '../data/dummyOrders';
import { deriveOrderConfirmationStatus } from '../utils/orderConfirmationStatus';
import { isCodPartialPaid } from '../utils/codPartialPayment.js';
import { orderPurchasedOnDate } from '../utils/orderDateRange.js';

export { isAuthenticated };

/* ─── Auth ─────────────────────────────────────────────────────────── */

export async function login(email, password) {
  const data = await apiRequest('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });

  if (!data?.success || !data?.token || !data?.admin) {
    return {
      success: false,
      message: data?.message || 'Login failed',
    };
  }

  setAuthSession(data.token, data.admin);
  return { success: true, user: data.admin, token: data.token };
}

export function logout() {
  clearAuthSession();
  // Signing out of the admin also locks the Farmer Intel Map again.
  clearFarmerIntelSession();
}

export function getCurrentUser() {
  return getStoredAdmin();
}

export function getAuthToken() {
  return getToken();
}

export async function getProfile() {
  const data = await apiRequest('/api/auth/profile');
  const admin = data?.admin || data?.data || data;
  if (admin && (admin.email || admin.full_name)) {
    setStoredAdmin(admin);
  }
  return admin;
}

export async function updateProfile({ full_name, email }) {
  const data = await apiRequest('/api/auth/profile', {
    method: 'PUT',
    body: { full_name, email },
  });
  const admin = data?.admin || data?.data || {
    ...getStoredAdmin(),
    full_name,
    email,
  };
  setStoredAdmin(admin);
  return { success: true, user: admin, message: data?.message };
}

export async function changePassword({
  current_password,
  new_password,
  confirm_password,
}) {
  const data = await apiRequest('/api/auth/change-password', {
    method: 'PUT',
    body: {
      current_password,
      new_password,
      confirm_password,
    },
  });
  return {
    success: true,
    message: data?.message || 'Password updated successfully',
  };
}

/* ─── Orders ───────────────────────────────────────────────────────── */

function unwrapList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.orders)) return data.orders;
  return [];
}

function unwrapItem(data) {
  if (!data) return null;
  if (data.order) return data.order;
  if (data.data && !Array.isArray(data.data)) return data.data;
  return data;
}

function formatDatePart(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10) || '—';
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTimePart(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function displayPaymentMode(order) {
  const mode = String(order?.payment_mode || order?.paymentMode || '')
    .trim()
    .toLowerCase();
  if (mode === 'cod') return 'COD';
  if (mode === 'razorpay') return 'Razorpay';
  const method = String(
    order?.payment_method || order?.paymentMethod || ''
  )
    .trim()
    .toLowerCase();
  if (method === 'cod' || method.includes('cash on delivery')) return 'COD';
  return 'Razorpay';
}

function isCancellationFlag(value) {
  return value === true || value === 1 || String(value || '').trim().toLowerCase() === 'true';
}

function storedPaymentStatus(order) {
  const status = String(order?.payment_status || order?.paymentStatus || '').trim();
  if (['offline paid', 'cod paid'].includes(status.toLowerCase())) return 'Paid';
  return status || 'Pending';
}

function storedPaymentMethod(order) {
  const method = String(order?.payment_method || order?.paymentMethod || '').trim();
  if (method.toLowerCase() === 'offline paid') return 'cod';
  return method || '—';
}

function storedOfflineSold(order) {
  return String(order?.offline_sold || order?.offlineSold || '').trim();
}

/** Normalize API snake_case order into UI-friendly fields. */
export function normalizeOrder(order) {
  if (!order) return null;

  const purchasedOn = orderPurchasedOnDate(order);
  const purchasedDateLabel = purchasedOn
    ? new Date(`${purchasedOn}T00:00:00+05:30`).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata', year: 'numeric', month: 'short', day: '2-digit',
      })
    : '';

  const addressParts = [
    order.address,
    order.city,
    order.state,
    order.pincode,
  ].filter(Boolean);

  return {
    ...order,
    id: order.id,
    orderNumber: order.order_number || order.orderNumber || String(order.id),
    customerName: order.customer_name || order.customerName || '',
    phone: order.phone || '',
    email: order.email || '',
    address: order.address || '',
    city: order.city || '',
    state: order.state || '',
    pincode: order.pincode || '',
    fullAddress: addressParts.join(', '),
    productSku: order.sku || 'PHM-001',
    product:
      (order.sku === 'PHB-002' ? 'pH Buffer Sachet Set (Pack of 3)' : '') ||
      order.product_name ||
      order.product ||
      order.item_name ||
      'Tel-Aqua pH Meter',
    quantity: order.quantity ?? 0,
    unitPrice: order.unit_price ?? order.unitPrice ?? 0,
    total: order.total_amount ?? order.total ?? 0,
    promoCode: String(order.promo_code || order.promoCode || '').trim(),
    discountAmount: Number(
      order.discount_amount ?? order.discountAmount ?? 0
    ) || 0,
    paymentMethod: storedPaymentMethod(order),
    paymentMode: displayPaymentMode(order),
    // COD advance: ₹199 partial payment (deducted from total) or, on older
    // orders, a ₹99 delivery fee on top. Null for orders placed without one.
    hasCodAdvance: Boolean(order.cod_advance_status),
    isCodPartialPaid: isCodPartialPaid(order),
    codAdvanceFee: order.cod_advance_fee == null ? null : Number(order.cod_advance_fee),
    codAdvanceStatus: order.cod_advance_status || '',
    codAdvancePaymentId: order.cod_advance_razorpay_payment_id || '',
    codAdvanceVerifiedAt: order.cod_advance_verified_at || null,
    codAmountDue: order.cod_amount_due == null ? null : Number(order.cod_amount_due),
    codFeeAcceptedAt: order.cod_fee_declaration_accepted_at || null,
    paymentStatus: storedPaymentStatus(order),
    paymentStatusLabel:
      isCodPartialPaid(order) && storedPaymentStatus(order).toLowerCase() === 'pending'
        ? 'COD Partially Paid'
        : storedPaymentStatus(order),
    offlineSold: storedOfflineSold(order),
    purchasedOn: order.purchased_on || order.purchasedOn || null,
    paymentDate: order.payment_date || order.paymentDate || order.created_at || order.date || null,
    orderConfirmationStatus: deriveOrderConfirmationStatus(order),
    paymentId:
      order.payment_id ||
      order.razorpay_payment_id ||
      order.razorpay_paymentId ||
      order.manual_payment_reference ||
      '',
    // Prepaid orders added by staff (Add Order → Prepaid): UPI / bank / payment-link reference.
    manualPaymentReference: order.manual_payment_reference || '',
    manualPaymentMethod: order.manual_payment_method || '',
    status: order.order_status || order.status || 'New',
    // Set by the API from the order lifecycle plus cancellation audit/shipment
    // records. This protects dashboard metrics from legacy stale statuses.
    isCancelled:
      isCancellationFlag(order.is_cancelled ?? order.isCancelled) ||
      Boolean(order.cancelled_at || order.canceled_at) ||
      ['cancelled', 'canceled'].includes(String(order.order_status || order.status || '').trim().toLowerCase()),
    date: purchasedDateLabel || formatDateTime(order.created_at || order.date),
    orderedDate: purchasedDateLabel || formatDatePart(order.created_at || order.date),
    // Purchased On is the business date, while created_at is the actual time
    // the order was entered. Show that entry time for Offline Sold too.
    orderedTime: formatTimePart(order.created_at || order.date),
    orderDate: purchasedOn ? `${purchasedOn}T00:00:00+05:30` : order.created_at || null,
    createdAt: order.created_at || null,
    updatedAt: order.updated_at || null,
    deletedAt: order.deleted_at || order.deletedAt || null,
    deletedBy: order.deleted_by_email || order.deletedBy || order.deleted_by || '',
    isSeen: Boolean(order.is_seen ?? order.isSeen ?? false),
    firstViewedAt: order.first_viewed_at || order.firstViewedAt || null,
    lastViewedAt: order.last_viewed_at || order.lastViewedAt || null,
    // Shipment / Delhivery fields
    shipmentRecordId: order.shipment_record_id || order.shipmentRecordId || null,
    fulfillmentStatus: order.fulfillment_status || order.fulfillmentStatus || 'unfulfilled',
    shippingProvider: order.shipping_provider || order.shippingProvider || 'Delhivery',
    courierName: order.courier_name || order.courierName || '',
    carrierId: order.carrier_id || order.carrierId || '',
    shipmentStatus: order.shipment_status || order.shipmentStatus || 'Not Created',
    shipmentStatusDisplay:
      order.shipment_status_display || order.shipmentStatusDisplay || '',
    shipmentStatusUpdatedAt:
      order.shipment_status_updated_at || order.shipmentStatusUpdatedAt || null,
    shipmentStatusUpdatedAtLabel: formatDateTime(
      order.shipment_status_updated_at || order.shipmentStatusUpdatedAt
    ),
    waybill: order.waybill || '',
    delhiveryShipmentId:
      order.delhivery_shipment_id || order.delhiveryShipmentId || '',
    shipmentCreatedAt: order.shipment_created_at || null,
    shipmentCreatedAtLabel: formatDateTime(order.shipment_created_at),
    serviceable: order.serviceable == null ? null : Boolean(Number(order.serviceable)),
    serviceabilityMessage: order.serviceability_message || '',
    serviceabilityCheckedAt: order.serviceability_checked_at || null,
    serviceabilityCheckedAtLabel: formatDateTime(order.serviceability_checked_at),
    shipmentConfirmedAt: order.shipment_confirmed_at || null,
    shipmentConfirmedAtLabel: formatDateTime(order.shipment_confirmed_at),
    labelData: order.label_data || order.labelData || '',
    pickupStatus: order.pickup_status || order.pickupStatus || 'Not Requested',
    pickupRequestedAt: order.pickup_requested_at || null,
    pickupRequestedAtLabel: formatDateTime(order.pickup_requested_at),
    pickupDate: order.pickup_date || null,
    pickupLocation: order.pickup_location || '',
    pickupReference: order.pickup_reference || '',
    trackingStatus: order.tracking_status || order.trackingStatus || '',
    trackingLocation: order.tracking_location || '',
    trackingStatusAt: order.tracking_status_at || null,
    trackingStatusAtLabel: formatDateTime(order.tracking_status_at),
    trackingUpdatedAt: order.tracking_updated_at || null,
    trackingUpdatedAtLabel: formatDateTime(order.tracking_status_at || order.tracking_updated_at),
    trackingRefreshedAtLabel: formatDateTime(order.tracking_updated_at),
    shipmentError: order.shipment_error || order.shipmentError || '',
    shipmentErrorAt: order.shipment_error_at || null,
    shipmentErrorAtLabel: formatDateTime(order.shipment_error_at),
    expectedDeliveryDate: order.expected_delivery_date || null,
    estimatedTat: order.estimated_tat || null,
    tatCheckedAt: order.tat_checked_at || null,
    tatCheckedAtLabel: formatDateTime(order.tat_checked_at),
    shippingCharge: order.shipping_charge ?? null,
    rateCalculatedAt: order.rate_calculated_at || null,
    rateCalculatedAtLabel: formatDateTime(order.rate_calculated_at),
    labelStatus: order.label_status || '',
    labelGeneratedAt: order.label_generated_at || null,
    labelGeneratedAtLabel: formatDateTime(order.label_generated_at),
    ndrStatus: order.ndr_status || '',
    ndrReason: order.ndr_reason || '',
  };
}

export async function getOrders() {
  const data = await apiRequest('/api/orders');
  return unwrapList(data).map(normalizeOrder);
}

/*
 * Farmer Intel Map has its own second login (separate email + password).
 * Its short-lived token is kept only for this browser tab (sessionStorage)
 * and sent in the X-Farmer-Intel-Token header.
 */
const FARMER_INTEL_TOKEN_KEY = 'farmerIntelSession';

export function getFarmerIntelSession() {
  try {
    const raw = window.sessionStorage.getItem(FARMER_INTEL_TOKEN_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.token || Date.now() >= Number(session.expiresAt || 0)) {
      window.sessionStorage.removeItem(FARMER_INTEL_TOKEN_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

export function clearFarmerIntelSession() {
  try { window.sessionStorage.removeItem(FARMER_INTEL_TOKEN_KEY); } catch { /* ignore */ }
}

export async function loginFarmerIntel(email, password) {
  const data = await apiRequest('/api/admin/farmer-intel/login', {
    method: 'POST',
    body: { email, password },
  });
  const session = {
    token: data.token,
    user: data.user,
    expiresAt: Date.now() + Math.max(60, Number(data.expiresInSeconds || 1800)) * 1000,
  };
  try { window.sessionStorage.setItem(FARMER_INTEL_TOKEN_KEY, JSON.stringify(session)); } catch { /* ignore */ }
  return session;
}

function farmerIntelRequest(path, options = {}) {
  const session = getFarmerIntelSession();
  return apiRequest(path, {
    ...options,
    headers: { ...(options.headers || {}), ...(session ? { 'X-Farmer-Intel-Token': session.token } : {}) },
  });
}

export function isFarmerIntelLocked(error) {
  return error?.status === 403 && error?.data?.code === 'FARMER_INTEL_LOGIN_REQUIRED';
}

export async function getFarmerIntelSummary(filters = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) search.set(key, value);
  }
  return farmerIntelRequest(`/api/admin/farmer-intel/summary${search.size ? `?${search}` : ''}`);
}

export async function getFarmerIntelBasemap() {
  return farmerIntelRequest('/api/admin/farmer-intel/basemap');
}

export async function getFarmerIntelPincodeOrders(pincode, options = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(options)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value);
  }
  return farmerIntelRequest(`/api/admin/farmer-intel/pincodes/${encodeURIComponent(pincode)}/orders?${search}`);
}

/**
 * Leads: customers who entered their checkout details but left without placing
 * the order. These are not orders (nothing to ship).
 */
/** Removes a lead from the Leads page (kept on record in the backend). */
export async function deleteLead(leadId, leadSource = 'cod_advance') {
  // checkout_leads and cod_advance_payments ids overlap, so the backend needs the source.
  const source = leadSource === 'checkout_lead' ? 'checkout_lead' : 'cod_advance';
  await apiRequest(`/api/orders/cod-advance/unpaid/${encodeURIComponent(leadId)}?source=${source}`, { method: 'DELETE' });
}

/** Leads → Confirm: partial payment received by QR; turns the lead into a COD order. */
export async function confirmLead(lead, { reference, method, paidOn, notify }) {
  return apiRequest('/api/orders/leads/confirm', {
    method: 'POST',
    body: {
      lead_type: lead.leadType === 'online' ? 'online' : 'cod',
      lead_source: lead.leadSource,
      lead_id: lead.leadType === 'online' ? lead.orderId : lead.leadId,
      reference,
      method,
      paid_on: paidOn,
      notify,
    },
  });
}

export async function getLeads() {
  const data = await apiRequest('/api/orders/cod-advance/unpaid');
  const checkouts = Array.isArray(data?.checkouts) ? data.checkouts : [];
  const onlineOrders = Array.isArray(data?.online_orders) ? data.online_orders : [];

  // Checkout details saved but no order placed (no order exists).
  const codLeads = checkouts.map((c) => ({
    ...normalizeOrder({
      id: `lead-${c.id}`,
      order_number: `LEAD-${c.id}`,
      customer_name: c.customer_name,
      phone: c.phone,
      email: c.email,
      address: c.address,
      city: c.city,
      state: c.state,
      pincode: c.pincode,
      quantity: c.quantity,
      // Which product the visitor was buying (pH meter or sachets).
      sku: String(c.product_id || '').includes('PHB-002') ? 'PHB-002' : 'PHM-001',
      product_name: c.product_name,
      total_amount: c.product_amount,
      promo_code: c.promo_code,
      payment_method: 'cod',
      payment_mode: 'cod',
      payment_status: 'Pending',
      order_status: 'pending',
      cod_amount_due: c.product_amount,
      created_at: c.created_at,
      updated_at: c.updated_at,
      is_seen: true,
    }),
    leadType: 'cod',
    leadId: c.id,
    // checkout_leads and cod_advance_payments ids can overlap; the backend needs the source.
    leadSource: c.lead_source || 'cod_advance',
  }));

  // Online: Razorpay order created but the payment is still Pending or Failed.
  const onlineLeads = onlineOrders.map((o) => ({
    ...normalizeOrder({ ...o, is_seen: true }),
    leadType: 'online',
    leadId: `order-${o.id}`,
    orderId: o.id,
  }));

  return [...codLeads, ...onlineLeads].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
}

export async function getDeletedOrders() {
  const data = await apiRequest('/api/orders/deleted');
  return unwrapList(data).map(normalizeOrder);
}

export async function exportDeletedOrders() {
  const data = await apiRequest('/api/orders/deleted/export');
  return {
    orders: unwrapList(data).map(normalizeOrder),
    count: Number(data?.count) || unwrapList(data).length,
  };
}

export async function exportOrders(filters) {
  const data = await apiRequest('/api/orders/export', {
    method: 'POST',
    body: filters,
  });
  return {
    orders: unwrapList(data).map(normalizeOrder),
    count: Number(data?.count) || unwrapList(data).length,
  };
}

export async function getOrderById(id) {
  const data = await apiRequest(`/api/orders/${id}`);
  return normalizeOrder(unwrapItem(data));
}

export async function markOrderSeen(id) {
  const data = await apiRequest(`/api/orders/${id}/mark-seen`, {
    method: 'POST',
    body: {},
  });
  window.dispatchEvent(new Event('orders:seen-changed'));
  return data;
}

export async function updateOrderStatus(id, status, paymentStatus) {
  const body = {};
  if (status !== undefined) body.order_status = status;
  if (paymentStatus !== undefined) body.payment_status = paymentStatus;

  const data = await apiRequest(`/api/orders/${id}`, {
    method: 'PUT',
    body,
  });
  return normalizeOrder(unwrapItem(data)) || (await getOrderById(id));
}

/**
 * PATCH /api/orders/:id/promo-code — change the promo code on record for an
 * order (amounts are not changed). An empty value removes the code.
 */
export async function updateOrderPromoCode(id, promoCode) {
  const data = await apiRequest(`/api/orders/${id}/promo-code`, {
    method: 'PATCH',
    body: { promo_code: String(promoCode || '').trim().toUpperCase() },
  });
  window.dispatchEvent(new CustomEvent('orders:changed', { detail: { id } }));
  return normalizeOrder(data?.order || unwrapItem(data)) || (await getOrderById(id));
}

/** PATCH /api/orders/:id/purchased-on — set Purchased On (YYYY-MM-DD) on an Offline Sold order. */
export async function updateOrderPurchasedOn(id, purchasedOn) {
  const data = await apiRequest(`/api/orders/${id}/purchased-on`, {
    method: 'PATCH',
    body: { purchased_on: purchasedOn },
  });
  window.dispatchEvent(new CustomEvent('orders:changed', { detail: { id } }));
  return normalizeOrder(data?.order || unwrapItem(data)) || (await getOrderById(id));
}

/**
 * PATCH /api/orders/:id/delivery-details — corrects this order's shipping
 * details only. Resolves with the courier outcome; rejects with
 * err.data.errors (field → message) on validation failure and err.data.code
 * (COURIER_LOCKED / COURIER_FIELD_UNSUPPORTED / …) when blocked.
 */
export async function updateOrderDeliveryDetails(id, details) {
  const data = await apiRequest(`/api/orders/${id}/delivery-details`, {
    method: 'PATCH',
    body: {
      customer_name: details.customer_name,
      phone: details.phone,
      address: details.address,
      city: details.city,
      state: details.state,
      pincode: details.pincode,
    },
  });
  window.dispatchEvent(new CustomEvent('orders:changed', { detail: { id } }));
  return {
    message: data?.message || 'Delivery details updated.',
    courierSync: data?.courier_sync || { status: 'not_required' },
    changes: Array.isArray(data?.changes) ? data.changes : [],
    shipment: data?.shipment || null,
  };
}

export async function getOrderDeliveryHistory(id) {
  const data = await apiRequest(`/api/orders/${id}/delivery-details/history`);
  return {
    history: Array.isArray(data?.history) ? data.history : [],
    courierSyncPending: Boolean(data?.courier_sync_pending),
  };
}

export async function createManualCodOrder(payload) {
  const data = await apiRequest('/api/orders/manual-cod', {
    method: 'POST',
    body: payload,
  });
  return { ...normalizeOrder(unwrapItem(data)), sachetAddonError: data?.sachet_addon_error || '' };
}

/** PATCH /api/orders/:id/sachet-addon — sales team add / change / remove pH Sachets add-on. */
export async function updateSachetAddon(orderId, payload) {
  return apiRequest(`/api/orders/${orderId}/sachet-addon`, { method: 'PATCH', body: payload });
}

/** Add Order → Prepaid: customer already paid in full (UPI / QR, bank, Razorpay link). */
export async function createManualPrepaidOrder(payload) {
  const data = await apiRequest('/api/orders/manual-prepaid', {
    method: 'POST',
    body: payload,
  });
  return { ...normalizeOrder(unwrapItem(data)), sachetAddonError: data?.sachet_addon_error || '' };
}

/** POST /api/promo/validate — checks a coupon without incrementing its usage. */
export async function validatePromoCode(code) {
  const data = await apiRequest('/api/promo/validate', {
    method: 'POST',
    body: { code },
  });
  return data?.promo || null;
}

export async function updateCodPaymentStatus(id, status = 'Paid') {
  const data = await apiRequest(`/api/orders/${id}/cod-payment`, {
    method: 'PATCH',
    body: { status },
  });
  return normalizeOrder(unwrapItem(data)) || (await getOrderById(id));
}

export async function markCodPaymentPaid(id) {
  return updateCodPaymentStatus(id, 'Paid');
}

export async function markSelectedCodPaymentsPaid(orderIds) {
  return apiRequest('/api/orders/cod-payment/bulk', {
    method: 'PATCH',
    body: { order_ids: orderIds },
  });
}

export async function deleteOrder(id) {
  await apiRequest(`/api/orders/${id}`, { method: 'DELETE' });
  window.dispatchEvent(new Event('orders:deleted'));
  return { success: true };
}

export async function downloadOrderInvoice(id) {
  const token = getToken();
  if (!token) {
    const error = new Error('Session expired. Please sign in again.');
    error.status = 401;
    throw error;
  }
  const response = await fetch(
    `${API_BASE_URL}/api/orders/${encodeURIComponent(id)}/invoice/download`,
    {
      method: 'GET',
      headers: {
        Accept: 'application/pdf, application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  if (response.status === 401) {
    clearAuthSession();
  }
  if (!response.ok || (!contentType.includes('pdf') && !contentType.includes('octet-stream'))) {
    let message = 'Invoice is being generated...';
    if (contentType.includes('json')) {
      const data = await response.json().catch(() => null);
      message = data?.message || message;
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.download = `order-${id}-invoice.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
  return { success: true };
}

export async function getOrderStats() {
  const orders = await getOrders();
  const statusOf = (o) => String(o.status || '').toLowerCase();
  const payOf = (o) => String(o.paymentStatus || '').toLowerCase();
  const shipOf = (o) => String(o.shipmentStatus || '').toLowerCase();
  const trackOf = (o) => String(o.trackingStatus || '').toLowerCase();

  return {
    total: orders.length,
    new: orders.filter((o) => ['new', 'pending'].includes(statusOf(o))).length,
    confirmed: orders.filter((o) => statusOf(o) === 'confirmed').length,
    delivered: orders.filter(
      (o) =>
        statusOf(o) === 'delivered' ||
        shipOf(o) === 'delivered' ||
        trackOf(o).includes('delivered')
    ).length,
    pendingPayments: orders.filter((o) => payOf(o) === 'pending').length,
    completedPayments: orders.filter((o) => payOf(o) === 'paid').length,
    paidOrders: orders.filter((o) => payOf(o) === 'paid').length,
    shipmentsCreated: orders.filter(
      (o) => o.waybill || !['', 'not created'].includes(shipOf(o))
    ).length,
    inTransit: orders.filter(
      (o) =>
        shipOf(o).includes('transit') ||
        trackOf(o).includes('transit') ||
        trackOf(o).includes('out for delivery') ||
        shipOf(o) === 'in transit'
    ).length,
    ndrExceptions: orders.filter(
      (o) =>
        shipOf(o).includes('ndr') ||
        trackOf(o).includes('ndr') ||
        shipOf(o) === 'failed' ||
        Boolean(o.shipmentError)
    ).length,
  };
}

export async function getDashboardStats({ from, to } = {}) {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  const data = await apiRequest(`/api/dashboard/stats${suffix}`);
  return {
    totalOrders: Number(data?.totalOrders || 0),
    razorpayFailedPendingOrders: Number(data?.razorpayFailedPendingOrders || 0),
    newOrders: Number(data?.newOrders || 0),
    paidOrders: Number(data?.paidOrders || 0),
    pendingPayments: Number(data?.pendingPayments || 0),
    codOrders: Number(data?.codOrders || 0),
    // Keep the server aggregate for the COD Paid dashboard card.  Without
    // this, Dashboard falls back to its limited Orders-list response, which
    // can be stale or omit older orders after a manual payment-status change.
    codPaidOrders: Number(data?.codPaidOrders || 0),
    rtoReturnOrders: Number(data?.rtoReturnOrders || 0),
    rtoDeliveredOrders: data?.rtoDeliveredOrders == null ? null : Number(data.rtoDeliveredOrders),
    rtoInTransitOrders: data?.rtoInTransitOrders == null ? null : Number(data.rtoInTransitOrders),
    cancelledExcludesRto: Boolean(data?.cancelledExcludesRto),
    staleCodOrders: data?.staleCodOrders == null ? null : Number(data.staleCodOrders),
    shipmentsCreated: Number(data?.shipmentsCreated || 0),
    cancelledOrders: Number(data?.cancelledOrders || 0),
    unseenOrders: Number(data?.unseenOrders || 0),
    deletedOrders: Number(data?.deletedOrders || 0),
    devicesSold: Number(data?.devicesSold || 0),
    codPendingDevices: Number(data?.codPendingDevices || 0),
    revenueReceived: Number(data?.revenueReceived || 0),
    todayDevicesSold: Number(data?.todayDevicesSold || 0),
    todayCodPendingDevices: Number(data?.todayCodPendingDevices || 0),
    todayRevenue: Number(data?.todayRevenue || 0),
    monthDevicesSold: Number(data?.monthDevicesSold || 0),
    monthCodPendingDevices: Number(data?.monthCodPendingDevices || 0),
    monthRevenue: Number(data?.monthRevenue || 0),
    analysis: {
      from: data?.analysis?.from || null,
      to: data?.analysis?.to || null,
      devicesSold: Number(data?.analysis?.devicesSold || 0),
      revenueReceived: Number(data?.analysis?.revenueReceived || 0),
      pendingRevenue: Number(data?.analysis?.pendingRevenue || 0),
    },
  };
}

/** Revenue report uses the same backend financial snapshot as dashboard sales. */
export async function getRevenueReport({ from, to }) {
  const params = new URLSearchParams({ from, to });
  const data = await apiRequest(`/api/revenue?${params.toString()}`);
  return {
    from: data?.from || from,
    to: data?.to || to,
    timezone: data?.timezone || 'Asia/Kolkata',
    receivedRevenue: Number(data?.receivedRevenue || 0),
    pendingCodRevenue: Number(data?.pendingCodRevenue || 0),
    razorpayRevenue: Number(data?.razorpayRevenue || 0),
    codRevenue: Number(data?.codRevenue || 0),
    codAdvanceRevenue: Number(data?.codAdvanceRevenue || 0),
    daily: Array.isArray(data?.daily) ? data.daily.map((item) => ({
      date: item.date,
      amount: Number(item.amount || 0),
    })) : [],
    orders: Array.isArray(data?.orders) ? data.orders.map((item) => ({
      ...item,
      amount: Number(item.amount || 0),
    })) : [],
  };
}

export function getOrderStatuses() {
  return [...ORDER_STATUSES];
}

export function getPaymentStatuses() {
  return [...PAYMENT_STATUSES];
}

export function getPaymentMethods() {
  return [...PAYMENT_METHODS];
}

/* ─── Products (ready for future GET /api/products) ────────────────── */

let productsStore = [];

export async function getProducts() {
  return [...productsStore];
}

export async function getProductById(id) {
  return productsStore.find((p) => p.id === id) || null;
}

export async function createProduct(product) {
  const nextNum = productsStore.length + 1;
  const newProduct = {
    ...product,
    id: `PRD-${String(nextNum).padStart(3, '0')}`,
    status: product.stock > 0 ? 'Active' : 'Out of Stock',
  };
  productsStore = [newProduct, ...productsStore];
  return newProduct;
}

export async function updateProduct(id, updates) {
  productsStore = productsStore.map((p) =>
    p.id === id
      ? {
          ...p,
          ...updates,
          status:
            updates.stock !== undefined
              ? updates.stock > 0
                ? updates.status || 'Active'
                : 'Out of Stock'
              : updates.status || p.status,
        }
      : p
  );
  return productsStore.find((p) => p.id === id) || null;
}

export async function deleteProduct(id) {
  productsStore = productsStore.filter((p) => p.id !== id);
  return { success: true };
}

/** Manual shipment statuses the admin can set from the Orders list. */
export const MANUAL_SHIPMENT_STATUS_OPTIONS = [
  { value: 'unfulfilled', label: 'Unfulfilled' },
  { value: 'picked_up', label: 'Picked Up' },
  { value: 'in_transit', label: 'In-Transit' },
  { value: 'out_for_delivery', label: 'Out-for-Delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'rto_in_transit', label: 'RTO-In-Transit' },
  { value: 'rto_delivered', label: 'RTO-Delivered' },
];

/** PATCH /api/orders/:id/shipment-status — admin manual shipment status update. */
export async function updateOrderShipmentStatus(id, status) {
  const data = await apiRequest(`/api/orders/${id}/shipment-status`, {
    method: 'PATCH',
    body: { status },
  });
  window.dispatchEvent(new CustomEvent('orders:changed', { detail: { id } }));
  return normalizeOrder(unwrapItem(data)) || (await getOrderById(id));
}

// ---------------------------------------------------------------------------
// Admin Activity Log (who changed what) — read-only
// ---------------------------------------------------------------------------

function activityQuery(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') params.set(key, String(value).trim());
  });
  const text = params.toString();
  return text ? `?${text}` : '';
}

export async function getActivityAccess() {
  try {
    const data = await apiRequest('/api/admin/activity-log/access');
    return Boolean(data?.data?.canView);
  } catch {
    return false;
  }
}

export async function getActivityLog(filters = {}) {
  const data = await apiRequest(`/api/admin/activity-log${activityQuery(filters)}`);
  return {
    rows: Array.isArray(data?.data) ? data.data : [],
    total: Number(data?.total) || 0,
    page: Number(data?.page) || 1,
    limit: Number(data?.limit) || 50,
  };
}

export async function getActivityFilters() {
  const data = await apiRequest('/api/admin/activity-log/filters');
  return {
    admins: Array.isArray(data?.data?.admins) ? data.data.admins : [],
    actions: Array.isArray(data?.data?.actions) ? data.data.actions : [],
  };
}

export async function getOrderActivity(orderId) {
  const data = await apiRequest(`/api/admin/activity-log/orders/${encodeURIComponent(orderId)}`);
  return Array.isArray(data?.data) ? data.data : [];
}
