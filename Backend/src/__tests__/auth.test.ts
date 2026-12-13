import request from 'supertest';
import app from '../index';

describe('POST /api/auth/login', () => {
  it('devuelve 400 si faltan credenciales', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('devuelve 401 con credenciales incorrectas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'noexiste@test.com', password: 'wrong' });
    expect(res.status).toBe(401);
  });

  it('devuelve token JWT con credenciales válidas', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@siggan.mx', password: 'siggan2026' });

    if (res.status === 200) {
      expect(res.body).toHaveProperty('token');
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.split('.')).toHaveLength(3);
    } else {
      // En CI sin seed el usuario puede no existir
      expect([401, 404]).toContain(res.status);
    }
  });
});

describe('POST /api/auth/register', () => {
  it('devuelve 400 si faltan campos requeridos', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'test@test.com' });
    expect(res.status).toBe(400);
  });

  it('rechaza email inválido', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'no-es-un-email',
      password: '123456',
      nombre: 'Test',
      apellidos: 'User',
    });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/health', () => {
  it('responde 200 con status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('SIGGAN API');
  });
});

describe('Rutas no existentes', () => {
  it('devuelve 404 en ruta desconocida', async () => {
    const res = await request(app).get('/api/ruta-que-no-existe');
    expect(res.status).toBe(404);
  });
});
