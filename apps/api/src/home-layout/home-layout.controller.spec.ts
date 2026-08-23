import 'reflect-metadata';

import { Test, TestingModule } from '@nestjs/testing';

import { HomeLayoutController } from './home-layout.controller';
import { HomeLayoutService } from './home-layout.service';

const GUARDS_METADATA = '__guards__';

describe('HomeLayoutController', () => {
  let controller: HomeLayoutController;
  let homeLayoutService: { getPublicLayout: jest.Mock };

  beforeEach(async () => {
    homeLayoutService = {
      getPublicLayout: jest.fn().mockResolvedValue({
        market: null,
        modules: [],
        source: 'compiled',
      }),
    };

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [HomeLayoutController],
      providers: [{ provide: HomeLayoutService, useValue: homeLayoutService }],
    }).compile();

    controller = moduleRef.get(HomeLayoutController);
  });

  it('read > given a market > then answers with the resolved layout', async () => {
    homeLayoutService.getPublicLayout.mockResolvedValue({
      market: 'VN',
      modules: [{ id: 'hero_banners', state: 'hidden' }],
      source: 'recorded',
    });

    await expect(controller.read('VN')).resolves.toEqual({
      market: 'VN',
      modules: [{ id: 'hero_banners', state: 'hidden' }],
      source: 'recorded',
    });
    expect(homeLayoutService.getPublicLayout).toHaveBeenCalledWith('VN');
  });

  /**
   * Home reads this BEFORE anyone can sign in (the region picker is the
   * market signal), so a guard here would be a deadlock, not a hardening.
   */
  it('carries no guard, so a signed-out device can read it', () => {
    const classGuards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        HomeLayoutController,
      ) as unknown[]) ?? [];
    const methodGuards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        HomeLayoutController.prototype.read,
      ) as unknown[]) ?? [];

    expect([...classGuards, ...methodGuards]).toEqual([]);
  });
});
