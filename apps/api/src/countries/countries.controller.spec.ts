import 'reflect-metadata';

import { Test } from '@nestjs/testing';

import { CountriesController } from './countries.controller';
import { CountriesService } from './countries.service';

const GUARDS_METADATA = '__guards__';

describe('CountriesController', () => {
  it('carries no guard, so a signed-out device can read the registry', async () => {
    await Test.createTestingModule({
      controllers: [CountriesController],
      providers: [
        {
          provide: CountriesService,
          useValue: { list: jest.fn().mockResolvedValue({ countries: [] }) },
        },
      ],
    }).compile();
    const classGuards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        CountriesController,
      ) as unknown[]) ?? [];
    const methodGuards =
      (Reflect.getMetadata(
        GUARDS_METADATA,
        CountriesController.prototype.list,
      ) as unknown[]) ?? [];
    expect([...classGuards, ...methodGuards]).toEqual([]);
  });
});
