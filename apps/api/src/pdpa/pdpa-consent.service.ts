import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { RecordConsentDto } from './dto/record-consent.dto';
import { PdpaConsent } from './schemas/pdpa-consent.schema';

@Injectable()
export class PdpaConsentService {
  constructor(
    @InjectModel(PdpaConsent.name)
    private readonly consentModel: Model<PdpaConsent>,
  ) {}

  // prod-readiness F13: persist the consent audit record. Append-only (each
  // accept/decline is a new dated event; the latest by consentId is current).
  async recordConsent(dto: RecordConsentDto, userId?: string) {
    const created = await this.consentModel.create({
      consentId: dto.consentId,
      userId:
        userId && Types.ObjectId.isValid(userId)
          ? new Types.ObjectId(userId)
          : undefined,
      method: dto.method,
      purposes: dto.purposes,
      locale: dto.locale,
    });
    return { recorded: true, id: created._id.toString() };
  }
}
