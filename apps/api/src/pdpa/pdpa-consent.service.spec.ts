import { Types } from 'mongoose';

import { PdpaConsentService } from './pdpa-consent.service';
import type { RecordConsentDto } from './dto/record-consent.dto';

// prod-readiness F13: consent must be persisted server-side (the app banner
// previously POSTed to a non-existent route and swallowed the 404).
describe('PdpaConsentService.recordConsent', () => {
  const dto: RecordConsentDto = {
    consentId: 'install-abc',
    method: 'IN_APP_ONBOARDING',
    purposes: [
      { purposeCode: 'CASHBACK_TRACKING', granted: true, consentText: 'x' },
      { purposeCode: 'ANALYTICS_TRACKING', granted: false, consentText: 'y' },
    ],
    locale: 'en',
  };

  const build = () => {
    const created = { _id: new Types.ObjectId() };
    const consentModel = { create: jest.fn().mockResolvedValue(created) };
    const service = new PdpaConsentService(consentModel as never);
    return { service, consentModel, created };
  };

  it('persists an anonymous consent record keyed by consentId', async () => {
    const { service, consentModel, created } = build();

    const result = await service.recordConsent(dto);

    expect(consentModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        consentId: 'install-abc',
        method: 'IN_APP_ONBOARDING',
        purposes: dto.purposes,
        locale: 'en',
        userId: undefined,
      }),
    );
    expect(result).toEqual({ recorded: true, id: created._id.toString() });
  });

  it('links a userId when a valid one is supplied', async () => {
    const { service, consentModel } = build();
    const userId = new Types.ObjectId().toHexString();

    await service.recordConsent(dto, userId);

    const arg = consentModel.create.mock.calls[0][0];
    expect(arg.userId).toBeInstanceOf(Types.ObjectId);
    expect(String(arg.userId)).toBe(userId);
  });

  it('ignores an invalid userId (records anonymously)', async () => {
    const { service, consentModel } = build();

    await service.recordConsent(dto, 'not-an-objectid');

    expect(consentModel.create.mock.calls[0][0].userId).toBeUndefined();
  });
});
