import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

import { HomeLayoutService } from './home-layout.service';

/**
 * The home layout every customer client reads with the homepage.
 *
 * Deliberately unauthenticated. Home renders before anyone can sign in
 * (the region picker is the market signal), so a guard here would be a
 * deadlock rather than a hardening, and the response carries nothing
 * private — only which closed catalog modules to draw and in which order.
 *
 * An empty collection is the meaningful default: it records no opinion, so
 * every client falls back to today's Thailand home order.
 */
@ApiTags('Home Layout')
@Controller('home-layout')
export class HomeLayoutController {
  constructor(private readonly homeLayoutService: HomeLayoutService) {}

  @Get()
  read(@Query('market') market?: string) {
    return this.homeLayoutService.getPublicLayout(market);
  }
}
