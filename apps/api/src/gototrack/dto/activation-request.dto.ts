import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString } from 'class-validator';

export const activationSources = [
  'gototrack',
  'gototrack_background_prompt',
  'gototrack_agent',
  'golink',
  'shop_detail',
  'line',
] as const;

export type ActivationSource = (typeof activationSources)[number];

export class ActivationRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  detectionEventId?: string;

  @ApiProperty()
  @IsString()
  merchantId: string;

  /**
   * @deprecated Ignored since the server derives the mint identity from
   * `merchantId`. Retained so existing app builds keep validating; remove once
   * no shipped client sends it.
   */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  offerId?: number;

  /** @deprecated Ignored — see `offerId`. */
  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  networkMerchantId?: number;

  @ApiProperty({ enum: activationSources })
  @IsIn(activationSources)
  source: ActivationSource;
}
