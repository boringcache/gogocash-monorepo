import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';

import { ReferralsService } from './referrals.service';
import type { AdminActor } from '../activity/admin-activity.actor';

// prod-readiness F16: referral approve/reject is a money decision (grants /
// reverses the referral payout) and must write an admin-activity audit entry
// naming the actor, like the other money mutations.
describe('ReferralsService approve/reject audit trail', () => {
  const actor: AdminActor = { id: 'admin-1', label: 'Ada Admin' };

  const buildService = (foundPoint: unknown) => {
    const append = jest.fn().mockResolvedValue(undefined);
    const pointModel = {
      findOneAndUpdate: jest.fn().mockReturnValue({
        lean: () => ({ exec: () => Promise.resolve(foundPoint) }),
      }),
    };
    const service = new ReferralsService(
      {} as never,
      {} as never,
      pointModel as never,
      { append } as never,
    );
    return { service, append, pointModel };
  };

  it('approve writes a referral.approved audit entry with the actor', async () => {
    const id = new Types.ObjectId().toHexString();
    const { service, append } = buildService({ _id: id, type: 'add' });

    await service.approve(id, actor);

    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({
        actor_type: 'admin',
        actor_id: 'admin-1',
        actor_label: 'Ada Admin',
        action: 'referral.approved',
        entity_type: 'point',
        entity_id: id,
      }),
    );
  });

  it('reject writes a referral.rejected audit entry with the actor', async () => {
    const id = new Types.ObjectId().toHexString();
    const { service, append } = buildService({ _id: id, type: 'remove' });

    await service.reject(id, actor);

    expect(append).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'referral.rejected', entity_id: id }),
    );
  });

  it('does not write an audit entry when the referral record is not found', async () => {
    const id = new Types.ObjectId().toHexString();
    const { service, append } = buildService(null);

    await expect(service.approve(id, actor)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(append).not.toHaveBeenCalled();
  });
});
