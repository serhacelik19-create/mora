import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((value) => value === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().url(),
  DATABASE_SSL: bool.default(false),
  CLIENT_ORIGINS: z.string().min(1),
  TOKEN_PEPPER: z.string().min(32),
  RESET_URL_SCHEME: z.string().min(1).default('mora://reset-password'),
  MEDIA_STORAGE_PATH: z.string().trim().min(1).default('uploads'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid server configuration', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = {
  ...parsed.data,
  clientOrigins: parsed.data.CLIENT_ORIGINS.split(',').map((value) => value.trim()).filter(Boolean),
};
