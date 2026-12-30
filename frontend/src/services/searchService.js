import { apiClient } from './api';

export async function runAdminGlobalSearch(query, params = {}) {
  const response = await apiClient.get('/admin/search', {
    params: { q: query, ...params },
  });
  return response.data;
}

