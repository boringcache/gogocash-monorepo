import { Logger } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { AnalyticsContext } from './analytics-context';
import { PostHog } from 'posthog-node';

const mockCapture = jest.fn();
const mockShutdown = jest.fn();
const mockOn = jest.fn();
const mockGa4Send = jest.fn();
const mockHasGrantedPurpose = jest.fn();

jest.mock('posthog-node', () => ({
  PostHog: jest.fn().mockImplementation(() => ({
    capture: mockCapture,
    shutdown: mockShutdown,
    on: mockOn,
  })),
}));

jest.mock('./destinations/ga4-measurement-protocol', () => ({
  GA4MeasurementProtocolDestination: jest.fn().mockImplementation(() => ({
    configured: true,
    sendEvent: mockGa4Send,
  })),
}));

const baseContext: AnalyticsContext = {
  userId: 'user-1',
  locale: 'th',
  platform: 'api',
};

describe('AnalyticsService', () => {
  const ORIGINAL_ENV = process.env;
  const createService = () =>
    new AnalyticsService({
      hasGrantedPurpose: mockHasGrantedPurpose,
    } as never);

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...ORIGINAL_ENV };
    process.env.POSTHOG_KEY = 'test-key';
    delete process.env.POSTHOG_ENABLED;
    delete process.env.SERVER_ANALYTICS_CONSENT_GATE;
    mockHasGrantedPurpose.mockResolvedValue(false);
    mockGa4Send.mockResolvedValue(undefined);
    mockShutdown.mockResolvedValue(undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
  });

  afterAll(() => {
    process.env = ORIGINAL_ENV;
  });

  describe('boot > transport hygiene', () => {
    it('given no POSTHOG_KEY > then warns and logs consent-gate mode=off', () => {
      delete process.env.POSTHOG_KEY;
      const warn = jest.spyOn(Logger.prototype, 'warn');
      const log = jest.spyOn(Logger.prototype, 'log');

      createService();

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('POSTHOG_KEY is missing'),
      );
      expect(log).toHaveBeenCalledWith(
        'PostHog analytics consent-gate mode=off',
      );
      expect(PostHog).not.toHaveBeenCalled();
    });

    it('given SERVER_ANALYTICS_CONSENT_GATE > then boot log reflects the env value', () => {
      process.env.SERVER_ANALYTICS_CONSENT_GATE = 'shadow';
      const log = jest.spyOn(Logger.prototype, 'log');

      createService();

      expect(log).toHaveBeenCalledWith(
        'PostHog analytics consent-gate mode=shadow',
      );
    });

    it('given a configured key > then wires the SDK error handler', () => {
      createService();

      expect(mockOn).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });

  describe('capture > given no POSTHOG_KEY', () => {
    it('then it no-ops without constructing a client', async () => {
      delete process.env.POSTHOG_KEY;
      const service = createService();

      await service.capture('page_view', baseContext, {
        page_type: 'home',
        page_path: '/',
      });

      expect(PostHog).not.toHaveBeenCalled();
      expect(mockCapture).not.toHaveBeenCalled();
    });
  });

  describe('capture > auto-appended properties', () => {
    it('given RAILWAY_ENVIRONMENT_NAME > then env, locale and platform are appended', async () => {
      process.env.RAILWAY_ENVIRONMENT_NAME = 'production';
      const service = createService();

      await service.capture('page_view', baseContext, {
        page_type: 'home',
        page_path: '/',
      });

      expect(mockCapture).toHaveBeenCalledWith({
        distinctId: 'user-1',
        event: 'page_view',
        properties: expect.objectContaining({
          page_type: 'home',
          page_path: '/',
          env: 'production',
          locale: 'th',
          platform: 'api',
          authenticated_user_id: 'user-1',
        }),
      });
    });

    it('given no RAILWAY_ENVIRONMENT_NAME > then env falls back to NODE_ENV', async () => {
      delete process.env.RAILWAY_ENVIRONMENT_NAME;
      process.env.NODE_ENV = 'test';
      const service = createService();

      await service.capture('page_view', baseContext, {
        page_type: 'home',
        page_path: '/',
      });

      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: expect.objectContaining({ env: 'test' }),
        }),
      );
    });

    it('given neither RAILWAY_ENVIRONMENT_NAME nor NODE_ENV > then env is "unknown"', async () => {
      delete process.env.RAILWAY_ENVIRONMENT_NAME;
      delete process.env.NODE_ENV;
      const service = createService();

      await service.capture('page_view', baseContext, {
        page_type: 'home',
        page_path: '/',
      });

      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: expect.objectContaining({ env: 'unknown' }),
        }),
      );
    });
  });

  describe('capture > $set passthrough', () => {
    it('given $set person properties > then they reach the client unchanged', async () => {
      const service = createService();

      await service.capture('user_login', baseContext, {
        auth_provider: 'google',
        $set: { locale: 'th', provider: 'google', platform: 'api' },
      });

      expect(mockCapture).toHaveBeenCalledWith(
        expect.objectContaining({
          properties: expect.objectContaining({
            $set: { locale: 'th', provider: 'google', platform: 'api' },
          }),
        }),
      );
    });
  });

  describe('capture > given no resolvable distinct id', () => {
    it('then it does not send the event', async () => {
      const service = createService();

      await service.capture(
        'page_view',
        { platform: 'api' },
        { page_type: 'home', page_path: '/' },
      );

      expect(mockCapture).not.toHaveBeenCalled();
    });
  });

  describe('capture > server-side marketing destinations', () => {
    const flushBackgroundSend = () =>
      new Promise<void>((resolve) => setImmediate(resolve));

    const withdrawProps = {
      amount_band: '0-100',
      withdraw_method: 'bank_transfer',
    } as const;

    it('given no durable marketing grant > then GA4 receives nothing', async () => {
      const service = createService();

      await service.capture(
        'withdraw_requested',
        {
          ...baseContext,
          consentId: 'install-denied',
        },
        withdrawProps,
      );
      await flushBackgroundSend();

      expect(mockHasGrantedPurpose).toHaveBeenCalledWith({
        consentId: 'install-denied',
        purposeCode: 'marketing_analytics',
        userId: 'user-1',
      });
      expect(mockGa4Send).not.toHaveBeenCalled();
    });

    it('given a durable marketing grant > then GA4 receives the routed event', async () => {
      mockHasGrantedPurpose.mockResolvedValue(true);
      const service = createService();

      await service.capture(
        'withdraw_requested',
        {
          ...baseContext,
          consentId: 'install-granted',
        },
        withdrawProps,
      );
      await flushBackgroundSend();

      expect(mockGa4Send).toHaveBeenCalledWith(
        'user-1',
        'withdraw_requested',
        expect.objectContaining({ authenticated_user_id: 'user-1' }),
      );
    });

    it('given consent storage is unavailable > then delivery fails closed', async () => {
      mockHasGrantedPurpose.mockRejectedValue(new Error('mongo unavailable'));
      const service = createService();

      await service.capture(
        'withdraw_requested',
        {
          ...baseContext,
          consentId: 'install-unknown',
        },
        withdrawProps,
      );
      await flushBackgroundSend();

      expect(mockGa4Send).not.toHaveBeenCalled();
    });
  });

  describe('onModuleDestroy > shutdown hygiene', () => {
    it('given a live client > then shuts down with a 3s timeout', async () => {
      const service = createService();

      await service.onModuleDestroy();

      expect(mockShutdown).toHaveBeenCalledWith(3_000);
    });

    it('given shutdown rejects > then logs a warning and does not throw', async () => {
      mockShutdown.mockRejectedValue(new Error('flush timed out'));
      const warn = jest.spyOn(Logger.prototype, 'warn');
      const service = createService();

      await expect(service.onModuleDestroy()).resolves.toBeUndefined();
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('PostHog shutdown failed'),
      );
    });
  });
});
