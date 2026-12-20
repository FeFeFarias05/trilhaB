import { registerDecorator, ValidationOptions } from 'class-validator';

const LIMITE_BCRYPT_BYTES = 72;
const LIMITE_TOKEN_SEGUNDOS = 7200;
const UNIDADES: Record<string, number> = { s: 1, m: 60, h: 3600 };

export function senhaDentroDoLimiteDoBcrypt(valor: unknown): boolean {
  return (
    typeof valor === 'string' &&
    Buffer.byteLength(valor, 'utf8') <= LIMITE_BCRYPT_BYTES
  );
}

export function duracaoAteDuasHoras(valor: unknown): boolean {
  const partes =
    typeof valor === 'string' ? /^(\d+)([smh])$/.exec(valor) : null;
  if (!partes) {
    return false;
  }
  const segundos = Number(partes[1]) * UNIDADES[partes[2]];
  return segundos > 0 && segundos <= LIMITE_TOKEN_SEGUNDOS;
}

const validador =
  (nome: string, regra: (valor: unknown) => boolean, mensagem: string) =>
  (opcoes?: ValidationOptions): PropertyDecorator =>
  (alvo, propriedade) =>
    registerDecorator({
      name: nome,
      target: alvo.constructor,
      propertyName: propriedade as string,
      options: { message: mensagem, ...opcoes },
      validator: { validate: regra },
    });

export const SenhaAte72Bytes = validador(
  'senhaAte72Bytes',
  senhaDentroDoLimiteDoBcrypt,
  'deve ter no máximo 72 bytes em UTF-8',
);

export const DuracaoAteDuasHoras = validador(
  'duracaoAteDuasHoras',
  duracaoAteDuasHoras,
  'deve ser uma duração em s, m ou h de no máximo 2 horas',
);
