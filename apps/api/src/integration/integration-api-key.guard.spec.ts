import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { IntegrationApiKeyGuard } from './integration-api-key.guard';
import { IntegrationService } from './integration.service';

describe('IntegrationApiKeyGuard', () => {
  let guard: IntegrationApiKeyGuard;
  const integrationService = {
    validateIntegrationApiKey: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationApiKeyGuard,
        {
          provide: IntegrationService,
          useValue: integrationService,
        },
      ],
    }).compile();

    guard = module.get<IntegrationApiKeyGuard>(IntegrationApiKeyGuard);
    jest.clearAllMocks();
  });

  it('rejects requests without X-API-Key', async () => {
    await expect(
      guard.canActivate(createContext(undefined)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('validates requests with X-API-Key', async () => {
    integrationService.validateIntegrationApiKey.mockResolvedValue(undefined);

    await expect(guard.canActivate(createContext('sk_sijaku_test'))).resolves.toBe(
      true,
    );
    expect(integrationService.validateIntegrationApiKey).toHaveBeenCalledWith(
      'sk_sijaku_test',
    );
  });
});

function createContext(apiKey?: string): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        headers: apiKey ? { 'x-api-key': apiKey } : {},
      }),
    }),
  } as ExecutionContext;
}

