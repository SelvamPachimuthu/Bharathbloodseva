import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '@raktasetu/shared';

export class RegisterDonorDto {
  @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup!: string;
  @IsDateString() dateOfBirth!: string;
  @IsIn(['FEMALE', 'MALE', 'OTHER']) gender!: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(30) @Max(250) weightKg?: number;
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @Matches(/^\d{6}$/) pinCode?: string;
  @IsOptional() @IsBoolean() emergencyContactable?: boolean;
}

export class UpdateDonorDto {
  @IsOptional() @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup?: string;
  @IsOptional() @IsDateString() dateOfBirth?: string;
  @IsOptional() @IsIn(['FEMALE', 'MALE', 'OTHER']) gender?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(30) @Max(250) weightKg?: number;
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @Matches(/^\d{6}$/) pinCode?: string;
  @IsOptional() @IsString() medicalNotes?: string;
}

export class ConsentDto {
  @IsIn(['EMERGENCY_CONTACT', 'DONATION_HISTORY', 'RESEARCH', 'MARKETING']) scope!: string;
  @IsIn(['GRANTED', 'REVOKED']) action!: 'GRANTED' | 'REVOKED';
}

export class RecordDonationDto {
  @IsString() facilityId!: string;
  @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup!: string;
  @IsIn(BLOOD_COMPONENTS as unknown as string[]) component!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(100) @Max(600) volumeMl?: number;
  @IsDateString() donatedAt!: string;
  @IsOptional() @IsString() notes?: string;
}
