import { motivoSecretoInvalido, requireSecret } from '../config/secrets';

describe('secrets — motivoSecretoInvalido', () => {
  const bueno = 'a'.repeat(64);

  it('acepta un secreto largo y propio', () => {
    expect(motivoSecretoInvalido(bueno)).toBeNull();
  });

  it('rechaza uno ausente o vacío', () => {
    expect(motivoSecretoInvalido(undefined)).toMatch(/no está definida/);
    expect(motivoSecretoInvalido('')).toMatch(/no está definida/);
  });

  it.each(['siggan-secret-key-2026', 'dev-secret', 'cambiar_este_secreto', 'SIGGAN_INTEGRITY_SALT_2026'])(
    'rechaza el valor publicado en el repo: %s',
    (valor) => {
      expect(motivoSecretoInvalido(valor, 1)).toMatch(/publicado en el repositorio/);
    },
  );

  it('rechaza el texto de ejemplo de .env.example', () => {
    expect(motivoSecretoInvalido('GENERA_con_openssl_rand_hex_32')).toMatch(/texto de ejemplo/);
  });

  it('rechaza uno demasiado corto', () => {
    expect(motivoSecretoInvalido('corto')).toMatch(/mínimo es 32/);
  });
});

describe('secrets — requireSecret fuera de test', () => {
  const entornoOriginal = process.env.NODE_ENV;
  const jwtOriginal = process.env.JWT_SECRET;

  afterEach(() => {
    process.env.NODE_ENV = entornoOriginal;
    if (jwtOriginal === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = jwtOriginal;
  });

  it('lanza si la variable falta: no hay valor por defecto', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.JWT_SECRET;
    expect(() => requireSecret('JWT_SECRET')).toThrow(/JWT_SECRET no está definida/);
  });

  it('lanza si la variable conserva un valor publicado', () => {
    process.env.NODE_ENV = 'development';
    process.env.JWT_SECRET = 'siggan-secret-key-2026';
    expect(() => requireSecret('JWT_SECRET')).toThrow(/publicado en el repositorio/);
  });

  it('devuelve el valor cuando es válido', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'b'.repeat(48);
    expect(requireSecret('JWT_SECRET')).toBe('b'.repeat(48));
  });

  it('bajo NODE_ENV=test usa un valor de prueba, nunca uno del repo', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.JWT_SECRET;
    const valor = requireSecret('JWT_SECRET');
    expect(valor).toMatch(/solo-para-jest/);
    expect(motivoSecretoInvalido(valor)).toBeNull();
  });
});
