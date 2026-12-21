import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  DurationUpToTwoHours,
  PasswordUpTo72Bytes,
} from '../common/validators';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

export class EnvVars {
  @IsUrl({ require_tld: false, require_protocol: true })
  A_API_URL!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT: number = 3002;

  @IsString()
  @MinLength(32)
  JWT_SECRET!: string;

  @DurationUpToTwoHours()
  JWT_EXPIRES_IN: string = '2h';

  @Transform(({ value }: { value: unknown }) =>
    value === 'true' || value === true
      ? true
      : value === 'false' || value === false || value === undefined
        ? false
        : value,
  )
  @IsBoolean()
  SEED_ENABLED: boolean = false;

  @ValidateIf((env: EnvVars) => env.SEED_ENABLED === true)
  @IsString()
  @MinLength(12)
  @PasswordUpTo72Bytes()
  SEED_PASSWORD?: string;

  @Matches(/^postgres(ql)?:\/\//)
  DATABASE_URL!: string;

  @IsIn(['mock', 'real'])
  GEMINI_MODE: 'mock' | 'real' = 'mock';

  @ValidateIf((env: EnvVars) => env.GEMINI_MODE === 'real')
  @IsString()
  @MinLength(20)
  GEMINI_API_KEY?: string;

  @Matches(/^[a-z0-9][a-z0-9.-]{0,59}$/)
  GEMINI_MODEL: string = 'gemini-3.5-flash-lite';
}

export function validateEnv(config: Record<string, unknown>): EnvVars {
  const env = plainToInstance(EnvVars, config);
  const errors = validateSync(env);
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('; ');
    throw new Error(`Invalid environment variables: ${details}`);
  }
  return env;
}
