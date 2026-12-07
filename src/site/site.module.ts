import { Module } from '@nestjs/common';
import { ContentModule } from '../content/content.module';
import { DebugController } from './debug.controller';
import { SiteController } from './site.controller';
import { SitePresenter } from './site.presenter';

@Module({
  imports: [ContentModule],
  controllers: [SiteController, DebugController],
  providers: [SitePresenter],
})
export class SiteModule {}
