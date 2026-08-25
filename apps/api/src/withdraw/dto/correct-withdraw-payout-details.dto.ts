import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

import {
  PAYOUT_TEXT_MAX_LENGTH,
  normalizePayoutDigits,
} from '@gogocash/contracts';

function normalizeAccountNumber(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return normalizePayoutDigits(value);
}

/**
 * Member replacement identifiers for reserved bank-transfer rows that are
 * waiting on corrected payout details. Amounts are not on this DTO on
 * purpose — the service CAS-matches the stored `amount_net` / `amount_total`
 * so a client cannot resize a reserved payout.
 */
export class CorrectWithdrawPayoutDetailsDto {
  @Transform(({ value }) => normalizeAccountNumber(value))
  @IsString()
  @Matches(/^[0-9]+$/)
  @MaxLength(20)
  @ApiProperty({ example: '1234567890' })
  account_number: string;

  @IsString()
  @MaxLength(PAYOUT_TEXT_MAX_LENGTH)
  @ApiProperty()
  account_name: string;

  @IsString()
  @MaxLength(PAYOUT_TEXT_MAX_LENGTH)
  @ApiProperty()
  bank_name: string;

  @IsOptional()
  @IsString()
  @MaxLength(8)
  @ApiPropertyOptional()
  bank_code?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-fA-F0-9]{24}$/)
  @ApiPropertyOptional()
  method_id?: string;
}
