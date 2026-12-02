import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import { randomUUID, UUID } from 'crypto';
import CacheService from '../../../infra/cache/CacheService';
import redis from '../../../infra/database/redis';
import { RedisClientType } from '@redis/client';

//  Section: mocking

jest.mock('../../../infra/database/redis.ts', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
    //  remarks: build-in methods in use
    get: jest.fn(async(key: string) => store.has(key) ? store.get(key) : null),
    set: jest.fn(async(key: string, val: any) => store.set(key, val)),
    del: jest.fn(async(key: string) =>  store.delete(key)  ),
    keys: jest.fn(async() => Array(store.keys())),
  },
}})

const cache_service = new CacheService();

//  Section: testing

//  remarks: (01) test set method
describe('infra:cache:set_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(01_01) check_set', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    //  remarks: check the pattern at redis
    expect((redis as RedisClientType).set).toHaveBeenCalledWith(
      key,
      JSON.stringify(value),
      { EX: expect.any(Number)}
  );
  });
});

//  remarks: (02) test get method, require to ensure set method is working first
describe('infra:cache:get_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(02_01) check_get', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    const output = await cache_service.get_cache(key);
    //  remarks: check the pattern at redis
    expect((redis as RedisClientType).get).toHaveBeenCalledWith(key)
    expect(output).toEqual(value)
  });
});

//  remarks: (03) test del method, require to ensure set method is working first
describe('infra:cache:del_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(03_01) check_del', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    //  remarks: check the pattern at redis
    expect(await cache_service.del_cache(key)).toBeUndefined()
    expect((redis as RedisClientType).del).toHaveBeenCalledWith(key)
  });
});

//  remarks: (04) test del pattern method (for overall), require to ensure set method is working first
describe('infra:cache:del_pattern', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
  {
    pattern: 'all:*',
    record: [ { key: `all:${randomUUID()}`, value: 'item 1 recorded.' },
    { key: `all:${randomUUID()}`, value: true },
    { key: `all:${randomUUID()}`, value: '' },
  ]},
  ])('(04_01) all_with_pattern', async ( { pattern, record }) => {
    //  remarks: test the method
    record.forEach(element => {
      cache_service.set_cache(element['key'], element['value'])
    });
    //  remarks: check the pattern at redis
    await cache_service.del_cache_by_pattern(pattern)
    expect((redis as RedisClientType).del).toHaveBeenCalled()
    //  remarks: 
  });
  it.each([
  {
    pattern: 'all:*',
    record: [
    { key: `all:${randomUUID()}`, value: 'item 1 recorded.' },
    { key: `all:${randomUUID()}`, value: true },
    { key: `all:${randomUUID()}`, value: '' },
    { key: 'test_leftover', value: '' },
  ]},
  ])('(04_02) not_all_with_pattern', async ( { pattern, record }) => {
    //  remarks: test the method
    record.forEach(element => {
      cache_service.set_cache(element['key'], element['value'])
    });
    //  remarks: check the pattern at redis
    await cache_service.del_cache_by_pattern(pattern)
    expect((redis as RedisClientType).del).toHaveBeenCalled()
    //  remarks: 
    expect(await cache_service.get_cache('test_leftover')).toBe('')
  });
});


