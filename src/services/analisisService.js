import api from '../api/axios';

export async function createAnalysis(payload) {
  const res = await api.post('/analisis', payload);
  return res.data;
}

  export async function getByPaciente(id, filtros = {}) {
    const params = Object.fromEntries(
      Object.entries(filtros || {}).filter(([, value]) => value !== undefined && value !== null && value !== '')
    );
    const config = Object.keys(params).length > 0 ? { params } : undefined;
    const res = await api.get(`/analisis/${id}`, config);
    return Array.isArray(res.data) ? res.data : [];
  }

  export async function getProbability(id) {
    const res = await api.get(`/analisisProbabilidad/${id}`);
    return res.data;
  }
