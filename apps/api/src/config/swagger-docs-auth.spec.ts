import {
  getSwaggerDocsAuthConfig,
  isSwaggerDocsBasicAuthValid,
} from './swagger-docs-auth';

describe('swagger docs auth', () => {
  it('uses configured username and password', () => {
    expect(
      getSwaggerDocsAuthConfig({
        NODE_ENV: 'production',
        SWAGGER_DOCS_USERNAME: 'docs-admin',
        SWAGGER_DOCS_PASSWORD: 'secret-password',
      }),
    ).toEqual({
      username: 'docs-admin',
      password: 'secret-password',
    });
  });

  it('defaults username when only password is configured', () => {
    expect(
      getSwaggerDocsAuthConfig({
        NODE_ENV: 'development',
        SWAGGER_DOCS_PASSWORD: 'secret-password',
      }),
    ).toEqual({
      username: 'admin',
      password: 'secret-password',
    });
  });

  it('allows unprotected docs outside production when password is not configured', () => {
    expect(
      getSwaggerDocsAuthConfig({
        NODE_ENV: 'development',
      }),
    ).toBeNull();
  });

  it('requires password in production', () => {
    expect(() =>
      getSwaggerDocsAuthConfig({
        NODE_ENV: 'production',
      }),
    ).toThrow('SWAGGER_DOCS_PASSWORD must be set in production');
  });

  it('accepts valid basic auth credentials', () => {
    expect(
      isSwaggerDocsBasicAuthValid(
        createBasicAuthHeader('docs-admin', 'secret-password'),
        {
          username: 'docs-admin',
          password: 'secret-password',
        },
      ),
    ).toBe(true);
  });

  it('rejects missing and invalid basic auth credentials', () => {
    const config = {
      username: 'docs-admin',
      password: 'secret-password',
    };

    expect(isSwaggerDocsBasicAuthValid(undefined, config)).toBe(false);
    expect(
      isSwaggerDocsBasicAuthValid(
        createBasicAuthHeader('docs-admin', 'wrong-password'),
        config,
      ),
    ).toBe(false);
    expect(
      isSwaggerDocsBasicAuthValid(
        createBasicAuthHeader('wrong-user', 'secret-password'),
        config,
      ),
    ).toBe(false);
  });
});

function createBasicAuthHeader(username: string, password: string): string {
  return `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`;
}
