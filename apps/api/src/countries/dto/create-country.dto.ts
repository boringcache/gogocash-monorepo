import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  Matches,
} from 'class-validator';

import {
  COUNTRY_FEE_LANES,
  COUNTRY_LOCALE_IDS,
  COUNTRY_PAYOUT_RAILS,
  type CountryFeeLane,
  type CountryLocaleId,
  type CountryPayoutRail,
} from '@gogocash/contracts';

export class CreateCountryDto {
  @ApiProperty({ example: 'ID' })
  @IsString()
  @Matches(/^[A-Za-z]{2}$/, {
    message: 'iso2 must be a two-letter country code',
  })
  iso2!: string;

  @ApiProperty({ example: 'Indonesia' })
  @IsString()
  @Matches(/\S/, { message: 'name is required' })
  name!: string;

  @ApiProperty({ example: 'Asia/Jakarta' })
  @IsString()
  @Matches(/^[A-Za-z]+(?:[_/][A-Za-z0-9+-]+)+$/, {
    message: 'timezone must be an IANA name such as Asia/Bangkok',
  })
  timezone!: string;

  @ApiProperty({ enum: COUNTRY_LOCALE_IDS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsIn(COUNTRY_LOCALE_IDS as unknown as readonly string[], { each: true })
  locale_ids!: CountryLocaleId[];

  @ApiProperty({ enum: COUNTRY_PAYOUT_RAILS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsIn(COUNTRY_PAYOUT_RAILS as unknown as readonly string[], { each: true })
  payout_rails!: CountryPayoutRail[];

  @ApiProperty({ enum: COUNTRY_FEE_LANES })
  @IsString()
  @IsIn(COUNTRY_FEE_LANES as unknown as readonly string[])
  fee_lane!: CountryFeeLane;
}
