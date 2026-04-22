import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { JumpLogService } from './jump-log.service';
import { CreateJumpLogDto } from './dto/create-jump-log.dto';
import { UpdateJumpLogDto } from './dto/update-jump-log.dto';
import { UpdateJumpLogStatusDto } from './dto/update-jump-log-status.dto';

@Controller('jump-logs')
export class JumpLogController {
  constructor(private readonly jumpLogService: JumpLogService) {}

  @Post()
  create(@Body() createJumpLogDto: CreateJumpLogDto) {
    return this.jumpLogService.create(createJumpLogDto);
  }

  @Get()
  findAll() {
    return this.jumpLogService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.jumpLogService.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() updateJumpLogDto: UpdateJumpLogDto) {
    return this.jumpLogService.updateGeneralInfo(id, updateJumpLogDto);
  }

  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() updateStatusDto: UpdateJumpLogStatusDto) {
    return this.jumpLogService.updateStatus(id, updateStatusDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.jumpLogService.remove(id);
  }
}
