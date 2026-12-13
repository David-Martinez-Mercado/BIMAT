import { Field, ID, InputType, Int } from '@nestjs/graphql';
import { ArrayMinSize, IsArray, IsOptional, IsString, IsUUID } from 'class-validator';

@InputType()
export class CrearGuiaReemoInput {
  @Field(() => ID) @IsUUID() uppOrigenId: string;
  @Field(() => ID, { nullable: true }) @IsOptional() @IsUUID() uppDestinoId?: string;
  @Field(() => [ID]) @IsArray() @ArrayMinSize(1, { message: 'Selecciona al menos un animal' }) animalIds: string[];
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() motivoMovimiento?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() transportista?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() placas?: string;
  @Field(() => Int, { nullable: true }) @IsOptional() vigenciaDias?: number;
}
