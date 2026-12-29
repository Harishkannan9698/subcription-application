import { apiClient } from './api';

export async function getMyInvoices(params = {}) {
  const response = await apiClient.get('/invoices/my-invoices', { params });
  return response.data;
}

export async function getInvoiceById(invoiceId) {
  const response = await apiClient.get(`/invoices/${encodeURIComponent(invoiceId)}`);
  return response.data;
}

export async function getInvoicePdf(invoiceId) {
  const response = await apiClient.get(
    `/invoices/${encodeURIComponent(invoiceId)}/pdf`
  );
  return response.data;
}

export async function getAdminInvoices(params = {}) {
  const response = await apiClient.get('/admin/invoices', { params });
  return response.data;
}

export async function getAdminInvoiceById(invoiceId) {
  const response = await apiClient.get(
    `/admin/invoices/${encodeURIComponent(invoiceId)}`
  );
  return response.data;
}

export async function getBillingSummary() {
  const response = await apiClient.get('/admin/invoices/summary');
  return response.data;
}

