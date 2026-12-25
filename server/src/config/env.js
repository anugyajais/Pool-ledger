import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/poolledger'),
  JWT_SECRET: z.string({ error: 'is missing' }).min(32, 'must be at least 32 characters'),
});

const result = schema.safeParse(process.env);

if (!result.success) {
  const problems = result.error.issues.map((issue) => `  ${issue.path.join('.')}: ${issue.message}`);
  console.error(`Invalid environment settings:\n${problems.join('\n')}\nRun "npm run setup" to create server/.env.`);
  process.exit(1);
}

export const env = Object.freeze(result.data);
