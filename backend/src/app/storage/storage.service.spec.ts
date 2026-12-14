import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import { StorageService } from './storage.service';
import {
  STORAGE_CONFIG,
  StorageConfig,
} from 'src/config/storage/storage.config';

const BASE = 'https://xyz.supabase.co';

const makeService = (key: string) => {
  const storage: StorageConfig = {
    supabaseUrl: BASE,
    serviceRoleKey: key,
    bucket: 'products',
    publicUrl: `${BASE}/storage/v1/object/public/products`,
  };
  const config = {
    getOrThrow: (name: string) => (name === STORAGE_CONFIG ? storage : null),
  } as unknown as ConfigService;
  const logger = {
    setContext: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
  } as unknown as PinoLogger;
  return new StorageService(config, logger);
};

describe('StorageService', () => {
  const realFetch = global.fetch;
  const fetchMock = jest.fn();
  const sentHeaders = () =>
    (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<
      string,
      string
    >;

  beforeEach(() => {
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterAll(() => {
    global.fetch = realFetch;
  });

  it('sends a new secret key on the apikey header only', async () => {
    await makeService('sb_secret_abc123').upload(
      'product-1/a.jpg',
      Buffer.from('x'),
      'image/jpeg',
    );
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${BASE}/storage/v1/object/products/product-1/a.jpg`,
    );
    expect(sentHeaders().apikey).toBe('sb_secret_abc123');
    expect(sentHeaders().Authorization).toBeUndefined();
  });

  it('sends a legacy service_role JWT as apikey and Bearer token', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoic2VydmljZV9yb2xlIn0.c2ln';
    await makeService(jwt).remove(['product-1/a.jpg']);
    expect(sentHeaders().apikey).toBe(jwt);
    expect(sentHeaders().Authorization).toBe(`Bearer ${jwt}`);
  });

  it('builds public URLs from keys and passes full URLs through', () => {
    const service = makeService('sb_secret_abc123');
    expect(service.publicUrl('product-1/a.jpg')).toBe(
      `${BASE}/storage/v1/object/public/products/product-1/a.jpg`,
    );
    expect(service.publicUrl('https://cdn.example/a.jpg')).toBe(
      'https://cdn.example/a.jpg',
    );
    expect(service.publicUrl(null)).toBeNull();
  });
});
