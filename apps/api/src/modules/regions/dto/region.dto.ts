import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNumber, IsOptional, IsString, Matches, Max, Min, MinLength } from 'class-validator';

export class ListCitiesQuery {
  @IsOptional() @IsString() districtId?: string;
  @IsOptional() @IsString() q?: string;
}

export class CreateCityDto {
  @IsString() districtId!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsNumber() latitude?: number;
  @IsOptional() @IsNumber() longitude?: number;
}

export class UpdateCityDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsNumber() latitude?: number;
  @IsOptional() @IsNumber() longitude?: number;
}

export class CreatePinCodeDto {
  @IsString() @Matches(/^\d{6}$/, { message: 'PIN code must be 6 digits' }) code!: string;
  @IsString() cityId!: string;
}

export class PaginationQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number = 20;
}
