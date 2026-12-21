import { registerDecorator, ValidationOptions } from 'class-validator';

const BCRYPT_LIMIT_BYTES = 72;
const TOKEN_LIMIT_SECONDS = 7200;
const UNITS: Record<string, number> = { s: 1, m: 60, h: 3600 };

export function passwordWithinBcryptLimit(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    Buffer.byteLength(value, 'utf8') <= BCRYPT_LIMIT_BYTES
  );
}

export function durationUpToTwoHours(value: unknown): boolean {
  const parts = typeof value === 'string' ? /^(\d+)([smh])$/.exec(value) : null;
  if (!parts) {
    return false;
  }
  const seconds = Number(parts[1]) * UNITS[parts[2]];
  return seconds > 0 && seconds <= TOKEN_LIMIT_SECONDS;
}

const validator =
  (name: string, rule: (value: unknown) => boolean, message: string) =>
  (options?: ValidationOptions): PropertyDecorator =>
  (target, property) =>
    registerDecorator({
      name,
      target: target.constructor,
      propertyName: property as string,
      options: { message, ...options },
      validator: { validate: rule },
    });

export const PasswordUpTo72Bytes = validator(
  'passwordUpTo72Bytes',
  passwordWithinBcryptLimit,
  'deve ter no máximo 72 bytes em UTF-8',
);

export const DurationUpToTwoHours = validator(
  'durationUpToTwoHours',
  durationUpToTwoHours,
  'deve ser uma duração em s, m ou h de no máximo 2 horas',
);
