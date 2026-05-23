const DEFAULT_PORT_BY_PROTOCOL: Record<string, string> = {
  'mysql:': '3306',
  'mariadb:': '3306',
  'postgres:': '5432',
  'postgresql:': '5432',
};

export interface MaskedDatabaseIdentity {
  protocol: string;
  host: string;
  port: string;
  database: string;
}

function fallbackIdentity(): MaskedDatabaseIdentity {
  return {
    protocol: 'unknown',
    host: 'unknown',
    port: 'unknown',
    database: 'unknown',
  };
}

export function getMaskedDatabaseIdentity(
  databaseUrl: string | undefined = process.env.DATABASE_URL,
): MaskedDatabaseIdentity {
  if (!databaseUrl) {
    return fallbackIdentity();
  }

  try {
    const parsed = new URL(databaseUrl);
    return {
      protocol: parsed.protocol.replace(/:$/, '') || 'unknown',
      host: parsed.hostname || 'unknown',
      port: parsed.port || DEFAULT_PORT_BY_PROTOCOL[parsed.protocol] || 'unknown',
      database: parsed.pathname.replace(/^\//, '') || 'unknown',
    };
  } catch {
    return fallbackIdentity();
  }
}
