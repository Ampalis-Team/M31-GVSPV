import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, IsString } from 'class-validator';

export class CreateDealerDto {
  @ApiProperty({ example: 'Concessionaria Rossi' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'Via Roma 1, Padova' })
  @IsString()
  @IsNotEmpty()
  address: string;

  @ApiProperty({ example: '+39 049 1234567' })
  @IsString()
  @IsNotEmpty()
  phone: string;

  @ApiProperty({ example: 'info@rossi.example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'operatore@rossi.example.com' })
  @IsEmail()
  adminEmail: string;
}
