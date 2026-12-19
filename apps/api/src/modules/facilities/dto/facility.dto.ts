import { Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PartialType } from '@nestjs/swagger';
import { BLOOD_COMPONENTS } from '@raktasetu/shared';

export class ListFacilitiesQuery {
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @IsString() districtId?: string;
  @IsOptional() @IsString() stateId?: string;
  @IsOptional() @Matches(/^\d{6}$/) pinCode?: string;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsIn(['PENDING', 'UNDER_REVIEW', 'VERIFIED', 'REJECTED', 'SUSPENDED']) verificationStatus?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}

export class RegisterBloodBankDto {
  @IsString() @MinLength(3) @MaxLength(160) name!: string;
  @IsString() @MinLength(3) registrationNumber!: string;
  @IsString() @MinLength(3) licenseNumber!: string;
  @IsOptional() @IsDateString() licenseExpiry?: string;
  @IsString() cityId!: string;
  @Matches(/^\d{6}$/) pinCode!: string;
  @IsString() addressLine!: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?: number;
  @IsString() phone!: string;
  @IsOptional() @IsString() emergencyPhone?: string;
  @IsEmail() email!: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() operatingHours?: string;
  @IsOptional() @IsArray() @IsIn(BLOOD_COMPONENTS as unknown as string[], { each: true }) services?: string[];
}

export class UpdateBloodBankDto extends PartialType(RegisterBloodBankDto) {}

export class RegisterHospitalDto {
  @IsString() @MinLength(3) @MaxLength(160) name!: string;
  @IsString() @MinLength(3) registrationNumber!: string;
  @IsIn(['GOVERNMENT', 'PRIVATE', 'TRUST', 'MUNICIPAL']) type!: string;
  @IsString() cityId!: string;
  @Matches(/^\d{6}$/) pinCode!: string;
  @IsString() addressLine!: string;
  @IsOptional() @IsNumber() @Min(-90) @Max(90) latitude?: number;
  @IsOptional() @IsNumber() @Min(-180) @Max(180) longitude?: number;
  @IsString() phone!: string;
  @IsEmail() email!: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() hasBloodStorage?: boolean;
  @IsOptional() @IsInt() @Min(0) beds?: number;
}

export class UpdateHospitalDto extends PartialType(RegisterHospitalDto) {}

export class VerifyFacilityDto {
  @IsIn(['VERIFIED', 'REJECTED', 'SUSPENDED']) decision!: 'VERIFIED' | 'REJECTED' | 'SUSPENDED';
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
