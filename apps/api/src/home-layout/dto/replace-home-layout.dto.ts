import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  ValidateNested,
} from 'class-validator';

import {
  HOME_LAYOUT_MODULE_IDS,
  HOME_LAYOUT_MODULE_STATES,
  WITHDRAW_MARKETS,
  type HomeLayoutModuleId,
  type HomeLayoutModuleState,
  type WithdrawMarket,
} from '@gogocash/contracts';

export class HomeLayoutModuleDto {
  @ApiProperty({ enum: HOME_LAYOUT_MODULE_IDS })
  @IsString()
  @IsIn(HOME_LAYOUT_MODULE_IDS as unknown as readonly string[])
  id!: HomeLayoutModuleId;

  @ApiProperty({ enum: HOME_LAYOUT_MODULE_STATES })
  @IsString()
  @IsIn(HOME_LAYOUT_MODULE_STATES as unknown as readonly string[])
  state!: HomeLayoutModuleState;
}

/**
 * Replace-set for one market. Named fields so `forbidNonWhitelisted`
 * rejects a module this build does not know. Length is locked to the
 * closed catalog; the service still refuses duplicates / missing ids.
 */
export class ReplaceHomeLayoutDto {
  @ApiProperty({ enum: WITHDRAW_MARKETS })
  @IsString()
  @IsIn(WITHDRAW_MARKETS as unknown as readonly string[])
  market!: WithdrawMarket;

  @ApiProperty({ type: [HomeLayoutModuleDto] })
  @IsArray()
  @ArrayMinSize(HOME_LAYOUT_MODULE_IDS.length)
  @ArrayMaxSize(HOME_LAYOUT_MODULE_IDS.length)
  @ValidateNested({ each: true })
  @Type(() => HomeLayoutModuleDto)
  modules!: HomeLayoutModuleDto[];
}
