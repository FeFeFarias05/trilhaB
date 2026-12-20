import { escopoDaRegional } from './escopo-da-regional';
import { UsuarioAutenticado } from './usuario-autenticado';

const auditor: UsuarioAutenticado = {
  sub: 'u1',
  papel: 'AUDITOR',
  regional: 'Sul',
};
const gestor: UsuarioAutenticado = {
  sub: 'u2',
  papel: 'GESTOR',
  regional: null,
};

describe('escopoDaRegional', () => {
  it('auditor recebe sempre a regional do token', () => {
    expect(escopoDaRegional(auditor)).toBe('Sul');
    expect(escopoDaRegional(auditor, 'Nordeste')).toBe('Sul');
  });

  it('gestor recebe o filtro ou undefined', () => {
    expect(escopoDaRegional(gestor, 'Nordeste')).toBe('Nordeste');
    expect(escopoDaRegional(gestor)).toBeUndefined();
  });

  it('auditor sem regional lança erro', () => {
    expect(() => escopoDaRegional({ ...auditor, regional: null })).toThrow();
  });
});
