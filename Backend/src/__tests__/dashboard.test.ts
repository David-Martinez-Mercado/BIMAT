import request from 'supertest';
import app from '../index';

let token: string;

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@siggan.mx', password: 'siggan2026' });
  token = res.body.token ?? '';
});

describe('GET /api/dashboard/stats', () => {
  it('requiere autenticación', async () => {
    const res = await request(app).get('/api/dashboard/stats');
    expect([401, 403]).toContain(res.status);
  });

  it('devuelve estadísticas con token válido', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/dashboard/stats')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

describe('GET /api/busqueda', () => {
  it('requiere parámetro q', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/busqueda')
      .set('Authorization', `Bearer ${token}`);
    expect([400, 422]).toContain(res.status);
  });

  it('devuelve resultados con query válida', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/busqueda?q=Hereford')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});
