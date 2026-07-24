import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class ConsentPurposeDto {
  @IsString()
  @MaxLength(120)
  purposeCode: string;

  @IsBoolean()
  granted: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  consentText?: string;
}

export class RecordConsentDto {
  // Stable per-install consent id (anonymous cookie/tracking consent).
  @IsString()
  @MaxLength(200)
  consentId: string;

  @IsString()
  @MaxLength(120)
  method: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ConsentPurposeDto)
  purposes: ConsentPurposeDto[];

  @IsOptional()
  @IsIn(['en', 'th'])
  locale?: 'en' | 'th';
}
