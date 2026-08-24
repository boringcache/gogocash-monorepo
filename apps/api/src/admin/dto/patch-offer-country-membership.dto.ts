import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsString, Matches } from 'class-validator';

export class PatchOfferCountryMembershipDto {
  @ApiProperty({ example: 'ID' })
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  market!: string;

  @ApiProperty({ enum: ['add', 'remove'] })
  @IsIn(['add', 'remove'])
  op!: 'add' | 'remove';
}
