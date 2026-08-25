import 'reflect-metadata';
import { ExecutionContext, HttpException } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';

import { AppModule } from 'src/app.module';

import { RateLimitGuard, RATE_LIMIT_KEY } from './rate-limit.guard';
import { RateLimitSharedModule } from './rate-limit-shared.module';
import {
  MongoRateLimitHitStore,
  RATE_LIMIT_HITS_COLLECTION,
} from './mongo-rate-limit.store';
import {
  MemoryRateLimitHitStore,
  RateLimitHitStore,
  setSharedRateLimitStore,
} from './rate-limit.store';

afterEach(() => {
  setSharedRateLimitStore(undefined);
});

const makeContext = (
  handler: (...args: unknown[]) => unknown,
  routePath: string,
  ip: string,
): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({
        ip,
        route: { path: routePath },
        headers: {},
      }),
    }),
    getHandler: () => handler,
    getClass: () => class {},
  }) as unknown as ExecutionContext;

describe('MemoryRateLimitHitStore', () => {
  it('shares one budget when two stores wrap the same Map', () => {
    const hits = new Map<string, number[]>();
    const replicaA = new MemoryRateLimitHitStore(hits);
    const replicaB = new MemoryRateLimitHitStore(hits);
    const now = 1_000_000;

    expect(replicaA.consume('mint', now, 60_000, 1).allowed).toBe(true);
    expect(replicaB.consume('mint', now + 1, 60_000, 1).allowed).toBe(false);
  });

  it('does not share when each replica has its own Map (the pre-#2068 defect)', () => {
    const replicaA = new MemoryRateLimitHitStore();
    const replicaB = new MemoryRateLimitHitStore();
    const now = 1_000_000;

    expect(replicaA.consume('mint', now, 60_000, 1).allowed).toBe(true);
    expect(replicaB.consume('mint', now + 1, 60_000, 1).allowed).toBe(true);
  });
});

describe('process-wide shared store', () => {
  it('two guards with different Reflectors share the process store after it is installed', () => {
    const shared = new MemoryRateLimitHitStore();
    const guardA = new RateLimitGuard(new Reflector());
    const guardB = new RateLimitGuard(new Reflector());
    const handler = () => undefined;
    Reflect.defineMetadata(
      RATE_LIMIT_KEY,
      { windowMs: 60_000, max: 1 },
      handler,
    );

    // Install AFTER construction — production boot order: Nest constructs
    // guards, then RateLimitSharedModule.onModuleInit sets the store.
    setSharedRateLimitStore(shared);

    expect(
      guardA.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toBe(true);
    expect(() =>
      guardB.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toThrow(HttpException);
  });

  it('async peek/record still shares one budget across two guards', async () => {
    const inner = new MemoryRateLimitHitStore();
    const asyncStore: RateLimitHitStore = {
      peek: (key, now, windowMs) =>
        Promise.resolve(inner.peek(key, now, windowMs)),
      record: (key, now, windowMs) =>
        Promise.resolve(inner.record(key, now, windowMs)),
    };
    setSharedRateLimitStore(asyncStore);
    const guardA = new RateLimitGuard(new Reflector());
    const guardB = new RateLimitGuard(new Reflector());
    const handler = () => undefined;
    Reflect.defineMetadata(
      RATE_LIMIT_KEY,
      { windowMs: 60_000, max: 1 },
      handler,
    );

    await expect(
      guardA.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).resolves.toBe(true);
    await expect(
      guardB.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).rejects.toBeInstanceOf(HttpException);
  });
});

describe('MongoRateLimitHitStore', () => {
  const fakeConnection = () => {
    const docs = new Map<
      string,
      { _id: string; hits: number[]; expiresAt: Date }
    >();
    const col = {
      findOne: async ({ _id }: { _id: string }) => docs.get(_id) ?? null,
      updateOne: async (
        { _id }: { _id: string },
        update: { $set: { hits: number[]; expiresAt: Date } },
        { upsert }: { upsert?: boolean } = {},
      ) => {
        if (upsert || docs.has(_id)) {
          docs.set(_id, {
            _id,
            hits: update.$set.hits,
            expiresAt: update.$set.expiresAt,
          });
        }
      },
      createIndex: async () => 'expiresAt_1',
    };
    return {
      docs,
      connection: { collection: () => col },
    };
  };

  it('shares one budget across two store instances on the same collection', async () => {
    const { connection } = fakeConnection();
    const replicaA = new MongoRateLimitHitStore(connection as never);
    const replicaB = new MongoRateLimitHitStore(connection as never);
    const now = 1_000_000;

    expect((await replicaA.consume('mint', now, 60_000, 1)).allowed).toBe(true);
    expect((await replicaB.consume('mint', now + 1, 60_000, 1)).allowed).toBe(
      false,
    );
  });

  it('writes the documented collection name', async () => {
    const docs = new Map<string, unknown>();
    const connection = {
      collection: (name: string) => {
        expect(name).toBe(RATE_LIMIT_HITS_COLLECTION);
        return {
          findOne: async ({ _id }: { _id: string }) => docs.get(_id) ?? null,
          updateOne: async (
            { _id }: { _id: string },
            update: { $set: unknown },
          ) => {
            docs.set(_id, { _id, ...(update.$set as object) });
          },
        };
      },
    };
    const store = new MongoRateLimitHitStore(connection as never);
    await store.record('k', 1, 60_000);
    expect(docs.has('k')).toBe(true);
  });
});

describe('RateLimitSharedModule', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    setSharedRateLimitStore(undefined);
  });

  it('is registered on the root AppModule', () => {
    const imports =
      Reflect.getMetadata(MODULE_METADATA.IMPORTS, AppModule) ?? [];
    expect(imports).toEqual(expect.arrayContaining([RateLimitSharedModule]));
  });

  it('does not install the process store when NODE_ENV=test', async () => {
    process.env.NODE_ENV = 'test';
    const ensureIndexes = jest.fn();
    const module = new RateLimitSharedModule({
      ensureIndexes,
    } as unknown as MongoRateLimitHitStore);
    await module.onModuleInit();
    expect(ensureIndexes).not.toHaveBeenCalled();

    const guardA = new RateLimitGuard(new Reflector());
    const guardB = new RateLimitGuard(new Reflector());
    const handler = () => undefined;
    Reflect.defineMetadata(
      RATE_LIMIT_KEY,
      { windowMs: 60_000, max: 1 },
      handler,
    );
    expect(
      guardA.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toBe(true);
    // Distinct Reflectors stay isolated in test — this is the existing spec
    // contract, and installing Mongo here would flake every guard unit test.
    expect(
      guardB.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toBe(true);
  });

  it('installs the process store outside test', async () => {
    process.env.NODE_ENV = 'production';
    const inner = new MemoryRateLimitHitStore();
    const ensureIndexes = jest.fn().mockResolvedValue(undefined);
    const module = new RateLimitSharedModule({
      ensureIndexes,
      peek: inner.peek.bind(inner),
      record: inner.record.bind(inner),
    } as unknown as MongoRateLimitHitStore);
    await module.onModuleInit();
    expect(ensureIndexes).toHaveBeenCalled();

    const guardA = new RateLimitGuard(new Reflector());
    const guardB = new RateLimitGuard(new Reflector());
    const handler = () => undefined;
    Reflect.defineMetadata(
      RATE_LIMIT_KEY,
      { windowMs: 60_000, max: 1 },
      handler,
    );
    expect(
      guardA.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toBe(true);
    expect(() =>
      guardB.canActivate(makeContext(handler, '/admin/login', '1.2.3.4')),
    ).toThrow(HttpException);

    module.onModuleDestroy();
  });
});
