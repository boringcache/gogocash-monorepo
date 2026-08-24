import { AdminService } from './admin.service';
import { HQ_ACCESS } from './scope/admin-geo-scope';

describe('AdminService.patchOfferCountryMembership', () => {
  const findById = jest.fn();
  const findByIdAndUpdate = jest.fn();

  function offerDoc(countries_iso: string[]) {
    return { _id: '507f1f77bcf86cd799439011', countries_iso, countries: '' };
  }

  beforeEach(() => {
    findById.mockReset();
    findByIdAndUpdate.mockReset();
  });

  it('adds ID without rewriting other markets', async () => {
    findById.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => offerDoc(['TH', 'VN']),
        }),
      }),
    });
    findByIdAndUpdate.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => offerDoc(['TH', 'VN', 'ID']),
        }),
      }),
    });
    const service = Object.create(AdminService.prototype) as AdminService;
    (service as unknown as { offerModel: unknown }).offerModel = {
      findById,
      findByIdAndUpdate,
    };
    await expect(
      service.patchOfferCountryMembership(
        '507f1f77bcf86cd799439011',
        { market: 'ID', op: 'add' },
        HQ_ACCESS,
      ),
    ).resolves.toEqual({ countries_iso: ['TH', 'VN', 'ID'] });
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $addToSet: { countries_iso: 'ID' } },
      { returnDocument: 'after' },
    );
  });

  it('adds MM without cloning tracking or rewriting other markets', async () => {
    findById.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => offerDoc(['TH']),
        }),
      }),
    });
    findByIdAndUpdate.mockReturnValue({
      select: () => ({
        lean: () => ({
          exec: async () => offerDoc(['TH', 'MM']),
        }),
      }),
    });
    const service = Object.create(AdminService.prototype) as AdminService;
    (service as unknown as { offerModel: unknown }).offerModel = {
      findById,
      findByIdAndUpdate,
    };
    await expect(
      service.patchOfferCountryMembership(
        '507f1f77bcf86cd799439011',
        { market: 'MM', op: 'add' },
        HQ_ACCESS,
      ),
    ).resolves.toEqual({ countries_iso: ['TH', 'MM'] });
    expect(findByIdAndUpdate).toHaveBeenCalledWith(
      '507f1f77bcf86cd799439011',
      { $addToSet: { countries_iso: 'MM' } },
      { returnDocument: 'after' },
    );
  });
});
