import { apiRequest } from './http';

export async function getPrebookLeads({ product = '', status = '' } = {}) {
  const qs = new URLSearchParams();
  if (product) qs.set('product', product);
  if (status) qs.set('status', status);
  const suffix = qs.toString() ? `?${qs.toString()}` : '';
  const data = await apiRequest(`/api/prebook-leads${suffix}`);
  return data?.leads || [];
}

export function updatePrebookLead(id, changes) {
  return apiRequest(`/api/prebook-leads/${id}`, { method: 'PATCH', body: changes });
}

export function deletePrebookLead(id) {
  return apiRequest(`/api/prebook-leads/${id}`, { method: 'DELETE' });
}

export function confirmPrebookLead(id, booking) {
  return apiRequest(`/api/prebook-leads/${id}/confirm`, { method: 'POST', body: booking });
}
