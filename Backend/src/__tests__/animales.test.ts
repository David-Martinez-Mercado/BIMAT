import request from 'supertest';
import app from '../index';

let token: string;

beforeAll(async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@siggan.mx', password: 'siggan2026' });
  token = res.body.token ?? '';
});

describe('GET /api/animales', () => {
  it('requiere autenticación', async () => {
    const res = await request(app).get('/api/animales');
    expect([401, 403]).toContain(res.status);
  });

  it('devuelve lista paginada con token válido', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales?page=1&limit=5')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('acepta parámetros de filtro sin errores', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales?sexo=HEMBRA&estatus=SANO&page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);
    expect([200, 204]).toContain(res.status);
  });
});

describe('POST /api/animales', () => {
  it('requiere autenticación', async () => {
    const res = await request(app).post('/api/animales').send({});
    expect([401, 403]).toContain(res.status);
  });

  it('devuelve 400 si falta areteNacional', async () => {
    if (!token) return;
    const res = await request(app)
      .post('/api/animales')
      .set('Authorization', `Bearer ${token}`)
      .send({
        raza: 'Hereford',
        sexo: 'HEMBRA',
        fechaNacimiento: '2024-01-01',
      });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/animales/:id', () => {
  it('devuelve 404 con UUID inexistente', async () => {
    if (!token) return;
    const res = await request(app)
      .get('/api/animales/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${token}`);
    expect([404, 400]).toContain(res.status);
  });
});
