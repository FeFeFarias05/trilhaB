import { validateEnv } from './env.validation';

const valid = {
  A_API_URL: 'http://a-api:3001',
  JWT_SECRET: 'secret',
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
    expect(() => validateEnv({ JWT_SECRET: 'secret' })).toThrow(/A_API_URL/);
  });

  it('rejeita A_API_URL que não seja URL', () => {
    expect(() => validateEnv({ ...valid, A_API_URL: 'nao-e-url' })).toThrow(
      /A_API_URL/,
    );
  });

  it('rejeita JWT_SECRET ausente', () => {
    expect(() => validateEnv({ A_API_URL: valid.A_API_URL })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('rejeita PORT fora do intervalo', () => {
    expect(() => validateEnv({ ...valid, PORT: '70000' })).toThrow(/PORT/);
  });
});
