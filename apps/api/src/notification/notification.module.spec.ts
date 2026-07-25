import { MODULE_METADATA } from '@nestjs/common/constants';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';

import { AdminModule } from 'src/admin/admin.module';
import { AppModule } from 'src/app.module';
import { EmailService } from 'src/email/email.service';
import { PointModule } from 'src/point/point.module';
import { TasksModule } from 'src/tasks/tasks.module';
import { User } from 'src/user/schemas/user.schema';
import { WithdrawModule } from 'src/withdraw/withdraw.module';
import { WithdrawService } from 'src/withdraw/withdraw.service';
import { NotificationController } from './notification.controller';
import { NotificationModule } from './notification.module';
import { NotificationPreferenceService } from './notification-preference.service';
import { NotificationService } from './notification.service';
import { NotificationDelivery } from './schemas/notification-delivery.schema';
import { NotificationPreference } from './schemas/notification-preference.schema';

const importsOf = (mod: unknown): unknown[] =>
  (Reflect.getMetadata(MODULE_METADATA.IMPORTS, mod) as unknown[]) ?? [];

/**
 * Boot guard. Injecting NotificationService into a module that does not import
 * NotificationModule fails Nest bootstrap with UnknownDependenciesException —
 * which in this repo means a failed Cloud Run / Railway health check, not a
 * local error. These assertions are cheap; the outage is not.
 */
describe('NotificationModule wiring', () => {
  it('is registered on the root AppModule so the HTTP routes exist', () => {
    expect(importsOf(AppModule)).toContain(NotificationModule);
  });

  it.each([
    ['WithdrawModule', WithdrawModule],
    ['TasksModule', TasksModule],
    ['PointModule', PointModule],
    // AdminModule provides WithdrawService directly (not just via WithdrawModule),
    // so it needs NotificationModule too. It was missing from this list, and the
    // staging api went down with UnknownDependenciesException on WithdrawService
    // (index 16, NotificationService) — the exact outage this file guards against.
    ['AdminModule', AdminModule],
  ])(
    '%s injects NotificationService, so it imports NotificationModule',
    (_name, mod) => {
      expect(importsOf(mod)).toContain(NotificationModule);
    },
  );

  // The hand-maintained list above only covers modules someone remembered to add
  // — which is how AdminModule slipped through. This derives the requirement
  // instead: ANY module that provides a NotificationService-injecting service
  // must import NotificationModule, so a new one cannot be forgotten.
  it('every module providing WithdrawService imports NotificationModule', () => {
    const providersOf = (mod: unknown): unknown[] =>
      (Reflect.getMetadata(MODULE_METADATA.PROVIDERS, mod) as unknown[]) ?? [];

    const candidates: ReadonlyArray<readonly [string, unknown]> = [
      ['AdminModule', AdminModule],
      ['WithdrawModule', WithdrawModule],
      ['TasksModule', TasksModule],
    ];

    const offenders = candidates
      .filter(([, mod]) => providersOf(mod).includes(WithdrawService))
      .filter(([, mod]) => !importsOf(mod).includes(NotificationModule))
      .map(([name]) => name);

    expect(offenders).toEqual([]);
  });

  it('resolves its own providers with the mongoose models and mail transport stubbed', async () => {
    const model = {
      findById: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
    };
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [NotificationModule],
    })
      .overrideProvider(getModelToken(User.name))
      .useValue(model)
      .overrideProvider(getModelToken(NotificationPreference.name))
      .useValue(model)
      .overrideProvider(getModelToken(NotificationDelivery.name))
      .useValue(model)
      .overrideProvider(EmailService)
      .useValue({ sendEmail: jest.fn() })
      .compile();

    expect(moduleRef.get(NotificationService)).toBeInstanceOf(
      NotificationService,
    );
    expect(moduleRef.get(NotificationPreferenceService)).toBeInstanceOf(
      NotificationPreferenceService,
    );
    expect(moduleRef.get(NotificationController)).toBeInstanceOf(
      NotificationController,
    );
  });
});
