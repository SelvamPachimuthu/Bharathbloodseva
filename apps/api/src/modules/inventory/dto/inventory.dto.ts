import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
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

export class RegisterBatchDto {
  @IsString() @MinLength(1) @MaxLength(64) batchNumber!: string;
  @IsOptional() @IsString() driveName?: string;
  @IsDateString() collectedAt!: string;
  @IsOptional() @IsString() notes?: string;
}

export class RegisterUnitDto {
  @IsOptional() @IsString() @MaxLength(64) uniqueUnitId?: string;
  @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup!: string;
  @IsIn(BLOOD_COMPONENTS as unknown as string[]) component!: string;
  @IsDateString() collectionDate!: string;
  @IsOptional() @IsDateString() expiryDate?: string;
  @IsOptional() @IsString() batchId?: string;
  @IsOptional() @IsString() donationId?: string;
  @IsOptional() @IsString() storageLocation?: string;
  @IsOptional() @IsString() notes?: string;
}

export class TestUnitDto {
  @IsIn(['TESTED_NON_REACTIVE', 'TESTED_REACTIVE', 'INCONCLUSIVE', 'QUARANTINED'])
  result!: 'TESTED_NON_REACTIVE' | 'TESTED_REACTIVE' | 'INCONCLUSIVE' | 'QUARANTINED';
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class ReleaseUnitDto {
  @IsOptional() @IsString() storageLocation?: string;
}

export class DiscardUnitDto {
  @IsString() @MinLength(3) @MaxLength(500) reason!: string;
}

export class ListUnitsQuery {
  @IsOptional() @IsString() facilityId?: string;
  @IsOptional() @IsIn(['AVAILABLE', 'RESERVED', 'ISSUED', 'EXPIRED', 'DISCARDED']) status?: string;
  @IsOptional() @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup?: string;
  @IsOptional() @IsIn(BLOOD_COMPONENTS as unknown as string[]) component?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(365) expiringInDays?: number;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}

export class ReserveUnitsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  unitIds!: string[];

  @IsIn(['EMERGENCY_REQUEST', 'HOSPITAL_REQUEST', 'PATIENT'])
  targetType!: 'EMERGENCY_REQUEST' | 'HOSPITAL_REQUEST' | 'PATIENT';

  @IsOptional() @IsString() emergencyRequestId?: string;
  @IsOptional() @IsString() hospitalId?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) @Max(1440) ttlMinutes?: number;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class IssueUnitsDto {
  @IsOptional() @IsArray() @IsString({ each: true }) reservationIds?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) unitIds?: string[];
  @IsOptional() @IsString() hospitalId?: string;
  @IsOptional() @IsString() issuedToReference?: string;
  @IsOptional() @IsString() externalCrossMatchRef?: string;
  @IsOptional() @IsString() notes?: string;
}

export class ListReservationsQuery {
  @IsOptional() @IsString() facilityId?: string;
  @IsOptional() @IsIn(['ACTIVE', 'FULFILLED', 'CANCELLED', 'EXPIRED']) status?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}

export class AvailabilityQueryDto {
  @IsOptional() @IsString() cityId?: string;
  @IsOptional() @IsString() districtId?: string;
  @IsOptional() @IsString() stateId?: string;
  @IsOptional() @Matches(/^\d{6}$/, { message: 'PIN code must be 6 digits' }) pinCode?: string;
  @IsOptional() @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup?: string;
  @IsOptional() @IsIn(BLOOD_COMPONENTS as unknown as string[]) component?: string;
}

export class SetThresholdDto {
  @IsIn(BLOOD_GROUPS as unknown as string[]) bloodGroup!: string;
  @IsIn(BLOOD_COMPONENTS as unknown as string[]) component!: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(10000) minimumUnits!: number;
}

export class ExpiringQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(90) days?: number = 7;
}
