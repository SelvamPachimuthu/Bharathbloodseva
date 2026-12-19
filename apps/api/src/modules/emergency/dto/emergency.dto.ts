import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { BLOOD_COMPONENTS, BLOOD_GROUPS } from '@raktasetu/shared';

export class CreateEmergencyRequestDto {
  @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup!: string;
  @IsIn(BLOOD_COMPONENTS as unknown as string[]) component!: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(20) unitsRequired!: number;
  @IsIn(['CRITICAL', 'URGENT', 'ROUTINE']) urgency!: string;
  @IsString() cityId!: string;
  @IsOptional() @Matches(/^\d{6}$/) pinCode?: string;
  @IsString() @MinLength(2) @MaxLength(120) patientName!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(130) patientAge?: number;
  @IsOptional() @IsString() patientGender?: string;
  @IsString() @Matches(/^\+?[0-9 -]{8,16}$/, { message: 'Invalid contact phone' }) contactPhone!: string;
  @IsOptional() @IsString() @MaxLength(2000) clinicalNotes?: string;
  @IsOptional() @IsString() supportingDocumentKey?: string;
  @IsOptional() @IsString() hospitalId?: string;
}

export class VerifyEmergencyRequestDto {
  @IsIn(['VERIFIED', 'REJECTED']) decision!: 'VERIFIED' | 'REJECTED';
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
  @IsOptional() @IsString() supportingDocumentKey?: string;
}

export class ConfirmAvailabilityDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @IsString({ each: true }) unitIds!: string[];
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class DeclineAvailabilityDto {
  @IsString() @MinLength(3) @MaxLength(500) reason!: string;
}

export class CancelEmergencyRequestDto {
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class ListEmergencyRequestsQuery {
  @IsOptional() @IsIn([
    'SUBMITTED',
    'VERIFIED',
    'SEARCHING',
    'CONFIRMED',
    'PARTIALLY_FULFILLED',
    'FULFILLED',
    'UNFULFILLED',
    'REJECTED',
    'CANCELLED',
    'EXPIRED',
  ]) status?: string;
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @IsIn(['CRITICAL', 'URGENT', 'ROUTINE']) urgency?: string;
  @IsOptional() @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup?: string;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}
