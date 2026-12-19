import { IsIn, IsString } from 'class-validator';

export class CheckoutDto {
  @IsString()
  @IsIn(['starter', 'network', 'enterprise'])
  planCode!: string;
}
