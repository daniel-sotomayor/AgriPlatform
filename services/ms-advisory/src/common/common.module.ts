import { Module, Global } from '@nestjs/common';
import { HttpService } from './services/http.service';
import { CacheService } from './services/cache.service';

@Global()
@Module({
  providers: [HttpService, CacheService],
  exports: [HttpService, CacheService],
})
export class CommonModule {}
