import { validateEnv } from './env.validation';

const valid = {
  A_API_URL: 'http://a-api:3001',
  JWT_SECRET: 'segredo-de-teste-com-mais-de-32-caracteres!',
  SEED_ENABLED: 'true',
  SEED_PASSWORD: 'senha-do-seed-123',
  DATABASE_URL: 'postgresql://u:p@db:5432/d?schema=bff',
};

describe('validateEnv', () => {
  it('aplica PORT 3002 por padrão', () => {
    expect(validateEnv(valid).PORT).toBe(3002);
  });

  it('converte PORT para número', () => {
    expect(validateEnv({ ...valid, PORT: '4000' }).PORT).toBe(4000);
  });

  it('aceita A_API_URL localhost', () => {
    expect(
      validateEnv({ ...valid, A_API_URL: 'http://localhost:3001' }).A_API_URL,
    ).toBe('http://localhost:3001');
  });

  it('rejeita A_API_URL ausente', () => {
    expect(() => validateEnv({})).toThrow(/A_API_URL/);
  });

  it('rejeita A_API_URL que não seja URL', () => {
    expect(() => validateEnv({ ...valid, A_API_URL: 'nao-e-url' })).toThrow(
      /A_API_URL/,
    );
  });

  it('rejeita PORT fora do intervalo', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });

  it('aplica JWT_EXPIRES_IN 2h por padrão', () => {
    expect(validateEnv(valid).JWT_EXPIRES_IN).toBe('2h');
  });

  it('rejeita JWT_SECRET ausente', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: undefined })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('rejeita JWT_SECRET curto sem exibir o valor', () => {
    const curto = 'x'.repeat(31);
    let mensagem = '';
    try {
      validateEnv({ ...valid, JWT_SECRET: curto });
    } catch (erro) {
      mensagem = (erro as Error).message;
    }
    expect(mensagem).toMatch(/JWT_SECRET/);
    expect(mensagem).not.toContain(curto);
  });

  it('rejeita SEED_PASSWORD ausente ou com menos de 12 caracteres', () => {
    expect(() => validateEnv({ ...valid, SEED_PASSWORD: undefined })).toThrow(
      /SEED_PASSWORD/,
    );
    expect(() =>
      validateEnv({ ...valid, SEED_PASSWORD: 'curta-11-ab' }),
    ).toThrow(/SEED_PASSWORD/);
  });

  it('rejeita DATABASE_URL ausente', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('SEED_ENABLED é false por padrão e aceita true', () => {
    expect(
      validateEnv({ ...valid, SEED_ENABLED: undefined }).SEED_ENABLED,
    ).toBe(false);
    expect(validateEnv(valid).SEED_ENABLED).toBe(true);
    expect(() => validateEnv({ ...valid, SEED_ENABLED: 'talvez' })).toThrow(
      /SEED_ENABLED/,
    );
  });

  it('SEED_PASSWORD só é exigida com o seed habilitado', () => {
    expect(() =>
      validateEnv({
        ...valid,
        SEED_ENABLED: 'false',
        SEED_PASSWORD: undefined,
      }),
    ).not.toThrow();
  });

  it.each(['2h', '120m', '7200s', '1h', '30m'])(
    'aceita JWT_EXPIRES_IN %s',
    (valor) => {
      expect(
        validateEnv({ ...valid, JWT_EXPIRES_IN: valor }).JWT_EXPIRES_IN,
      ).toBe(valor);
    },
  );

  it.each(['3h', '121m', '7201s', '1d', '0h', '2', '99999h', 'abc'])(
    'rejeita JWT_EXPIRES_IN %s',
    (valor) => {
      expect(() => validateEnv({ ...valid, JWT_EXPIRES_IN: valor })).toThrow(
        /JWT_EXPIRES_IN/,
      );
    },
  );

  it('rejeita SEED_PASSWORD com mais de 72 bytes', () => {
    const acentuada = 'é'.repeat(40);
    expect(acentuada).toHaveLength(40);
    expect(() => validateEnv({ ...valid, SEED_PASSWORD: acentuada })).toThrow(
      /SEED_PASSWORD/,
    );
    expect(
      validateEnv({ ...valid, SEED_PASSWORD: 'é'.repeat(36) }).SEED_PASSWORD,
    ).toHaveLength(36);
  });
});
