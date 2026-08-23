import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { AdminActivityModule } from '../admin/activity/admin-activity.module';
import { AuthAdminGuard } from '../admin/jwt-auth-admin.guard';
import { RolesGuard } from '../admin/roles.guard';
import { AdminCountriesController } from './admin-countries.controller';
import { CountriesService } from './countries.service';
import { CountryEntry, CountryEntrySchema } from './schemas/country.schema';

@Module({
  imports: [
    JwtModule.register({ secret: process.env.JWT_ADMIN_SECRET }),
    MongooseModule.forFeature([
      { name: CountryEntry.name, schema: CountryEntrySchema },
    ]),
    AdminActivityModule,
  ],
  controllers: [AdminCountriesController],
  providers: [CountriesService, AuthAdminGuard, RolesGuard],
  exports: [CountriesService],
})
export class CountriesModule {}
