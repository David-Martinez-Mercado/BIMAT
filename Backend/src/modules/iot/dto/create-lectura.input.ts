import { Field, Float, ID, InputType, Int } from '@nestjs/graphql';
import { IsNumber, IsOptional, IsString } from 'class-validator';

@InputType()
export class CreateLecturaInput {
  @Field(() => ID, { nullable: true }) @IsOptional() @IsString() animalId?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() rfidTag?: string;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() areteNacional?: string;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsNumber() loraNodeId?: number;
  @Field() @IsString() nodoId: string;
  @Field(() => Float) @IsNumber() latitud: number;
  @Field(() => Float) @IsNumber() longitud: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() temperatura?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsNumber() rssi?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() bateria?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsNumber() ritmoCardiaco?: number;
  @Field(() => Int, { nullable: true }) @IsOptional() @IsNumber() estres?: number;
  @Field(() => Float, { nullable: true }) @IsOptional() @IsNumber() saturacionO2?: number;
  @Field(() => String, { nullable: true }) @IsOptional() @IsString() actividad?: string;
}
