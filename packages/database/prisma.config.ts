import { defineConfig, env } from 'prisma/config'
import dotenv from 'dotenv'

// Load environment variables from .env file
dotenv.config()

type Env = {
  DATABASE_URL: string
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    url: env<Env>('DATABASE_URL'),
  },
})
