import { ForbiddenException } from '@nestjs/common';
import { MyCashbackClaimService } from './mycashback-claim.service';

describe('MyCashbackClaimService product kill switch', () => {
  const userModel = {
    exists: jest.fn(),
    findOne: jest.fn(),
    updateOne: jest.fn(),
  };
  const otpModel = {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    deleteOne: jest.fn(),
  };
  const myCashbackModel = { find: jest.fn() };
  const emailService = { sendOtp: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects every public claim path before database, Firebase, or email work', async () => {
    const service = new MyCashbackClaimService(
      otpModel as never,
      userModel as never,
      myCashbackModel as never,
      emailService as never,
    );
    const userId = '665f0a1b2c3d4e5f67890123';

    for (const attempt of [
      () => service.requestEmailClaim(userId, 'member@example.com'),
      () => service.verifyEmailClaim(userId, 'member@example.com', '123456'),
      () => service.claimByPhoneToken(userId, 'firebase-id-token'),
    ]) {
      await expect(attempt()).rejects.toThrow(ForbiddenException);
    }

    expect(userModel.exists).not.toHaveBeenCalled();
    expect(userModel.findOne).not.toHaveBeenCalled();
    expect(userModel.updateOne).not.toHaveBeenCalled();
    expect(otpModel.findOne).not.toHaveBeenCalled();
    expect(otpModel.findOneAndUpdate).not.toHaveBeenCalled();
    expect(otpModel.deleteOne).not.toHaveBeenCalled();
    expect(myCashbackModel.find).not.toHaveBeenCalled();
    expect(emailService.sendOtp).not.toHaveBeenCalled();
  });
});
