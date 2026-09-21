import { Controller, Get, Head } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';

@Controller('api/health')
export class AppController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async checkHealth() {
    // Query DB to keep Supabase awake
    await this.prisma.tb_user.count();
    return { status: 'OK' };
  }

  @Head()
  async checkHealthHead() {
    await this.prisma.tb_user.count();
    return;
  }
}
