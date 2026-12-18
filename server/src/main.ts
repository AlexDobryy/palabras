import 'reflect-metadata'
import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, Patch, Post } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { Collection } from './collection'

@Injectable()
class WordsService extends Collection {}

@Controller('words')
class WordsController {
  constructor(private readonly service:WordsService){}

  @Get()
  list(){ return this.service.list() }

  @Post()
  add(@Body() body:{spanish?:unknown,russian?:unknown}){
    const word = this.service.add(body)
    if (!word) throw new BadRequestException('Заполни оба поля. Максимум 100 символов в каждом.')
    return word
  }

  @Patch(':id')
  update(@Param('id') id:string, @Body() body:{learned?:unknown}){
    if (typeof body?.learned !== 'boolean') throw new BadRequestException('Нужен статус learned')
    const word = this.service.update(id,body.learned)
    if (!word) throw new NotFoundException('Обнови словарь')
    return word
  }
}

@Module({controllers:[WordsController],providers:[WordsService]})
class WordsModule {}

@Module({imports:[WordsModule]})
class AppModule {}

async function start(){
  const app = await NestFactory.create(AppModule)
  await app.listen(3000,'127.0.0.1')
}
void start()
