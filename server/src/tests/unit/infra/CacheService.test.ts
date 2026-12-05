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
      get: jest.fn(async (key: string) => (store.has(key) ? store.get(key) : null)),
      set: jest.fn(async (key: string, val: any, opts?: { NX?: boolean }) => {
        if (opts?.NX && store.has(key)) return null;
        store.set(key, val);
        return 'OK';
      }),
      del: jest.fn(async (key: string) => store.delete(key)),
      keys: jest.fn(async () => Array.from(store.keys())),
    },
  };
});

const cache_service = new CacheService();

//  Section: testing

//  remarks: (01) test set method
describe('infra:cache:set_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  //  remarks; (01_01) valid cases
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(01_01) check_set', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    //  remarks: check the pattern at redis
    expect((redis as RedisClientType).set).toHaveBeenCalledWith(key, JSON.stringify(value), {
      EX: expect.any(Number),
    });
  });
  //  remarks: (01_02) invalid case, with invalid or empty key / values
  it.each([
    { key: randomUUID(), value: undefined },
    { key: randomUUID(), value: null },
    { key: undefined as unknown as string, value: 'item 1 recorded.' },
    { key: '', value: 'item 1 recorded.' },
    { key: '   ', value: 'item 1 recorded.' },
  ])('(01_02) invalid_case', async ({ key, value }) => {
    await expect(cache_service.set_cache(key, value)).rejects.toThrow();
    expect((redis as RedisClientType).set).not.toHaveBeenCalled();
  });
});

//  remarks: (02) test get method, require to ensure set method is working first
describe('infra:cache:get_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  //  remarks: (02_01) valid cases
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(02_01) check_get', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    const output = await cache_service.get_cache(key);
    //  remarks: check the pattern at redis
    expect((redis as RedisClientType).get).toHaveBeenCalledWith(key);
    expect(output).toEqual(value);
  });
  //  remarks: (02_02) invalid case, with missing key
  it.each([{ key: randomUUID() }])('(02_02) missing_key', async ({ key }) => {
    await expect(cache_service.get_cache(key)).resolves.toBeNull();
    expect((redis as RedisClientType).get).toHaveBeenCalledWith(key);
  });
  //  remarks: (02_03) invalid case, with invalid key
  it.each([{ key: '' }, { key: '   ' }])('(02_03) invalid_key', async ({ key }) => {
    await expect(cache_service.get_cache(key)).rejects.toThrow();
    expect((redis as RedisClientType).get).not.toHaveBeenCalled();
  });
});

//  remarks: (03) test del method, require to ensure set method is working first
describe('infra:cache:del_cache', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  //  remarks: (03_01) valid cases
  it.each([
    { key: randomUUID(), value: 'item 1 recorded.' },
    { key: randomUUID(), value: true },
    { key: randomUUID(), value: '' },
  ])('(03_01) check_del', async ({ key, value }) => {
    //  remarks: test the method
    cache_service.set_cache(key, value);
    //  remarks: check the pattern at redis
    expect(await cache_service.del_cache(key)).toBeUndefined();
    expect((redis as RedisClientType).del).toHaveBeenCalledWith(key);
  });
  //  remakrs: (03_02): invalid case with invalid keys
  it.each([{ key: '' }, { key: '   ' }])('(03_02) invalid_key', async ({ key }) => {
    await expect(cache_service.del_cache(key)).rejects.toThrow();
    expect((redis as RedisClientType).del).not.toHaveBeenCalled();
  });
});

//  remarks: (04) test del pattern method (for overall), require to ensure set method is working first
describe('infra:cache:del_pattern', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  //  remarks: (04_01) all record with the pattern to be removed
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    {
      pattern: 'all:*',
      record: [
        { key: `all:${randomUUID()}`, value: 'item 1 recorded.' },
        { key: `all:${randomUUID()}`, value: true },
        { key: `all:${randomUUID()}`, value: '' },
      ],
    },
  ])('(04_01) all_with_pattern', async ({ pattern, record }) => {
    //  remarks: test the method
    record.forEach((element) => {
      cache_service.set_cache(element['key'], element['value']);
    });
    //  remarks: check the pattern at redis
    await cache_service.del_cache_by_pattern(pattern);
    expect((redis as RedisClientType).del).toHaveBeenCalled();
  });
  //  remarks: (04_02) not all items with pattern, residuals left
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    {
      pattern: 'all:*',
      record: [
        { key: `all:${randomUUID()}`, value: 'item 1 recorded.' },
        { key: `all:${randomUUID()}`, value: true },
        { key: `all:${randomUUID()}`, value: '' },
        { key: 'test_leftover', value: '' },
      ],
    },
  ])('(04_02) not_all_with_pattern', async ({ pattern, record }) => {
    //  remarks: test the method
    record.forEach((element) => {
      cache_service.set_cache(element['key'], element['value']);
    });
    //  remarks: check the pattern at redis
    await cache_service.del_cache_by_pattern(pattern);
    expect((redis as RedisClientType).del).toHaveBeenCalled();
    //  remarks:
    expect(await cache_service.get_cache('test_leftover')).toBe('');
  });
});

//  remarks: (05) create key labelling

describe('infra:cache:create_key', () => {
  //  remarks: (05_01) valid case
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID() }])(
    '(05_01) valid_case',
    async ({ tb_name, id }) => {
      expect(cache_service.create_key(tb_name, id)).toEqual(
        `${tb_name.toLocaleLowerCase()}:${id.toLowerCase()}`
      );
    }
  );
});

//  remarks: (06) validate key labelling

describe('infra:cache:validate_key', () => {
  //  remarks: (06_01) valid cases
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ key: 'user' }, { key: `user/${randomUUID()}` }])(
    '(06_01) valid_case',
    async ({ key }) => {
      expect(cache_service.validate_key(key)).toEqual(key.trim().toLowerCase().replace(' ', ''));
    }
  );
  // remarks: (06_02) invalid case with invalid keys
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ key: '' }, { key: '   ' }, { key: undefined as unknown as string }])(
    '(06_02) invalid_case',
    async ({ key }) => {
      expect(() => cache_service.validate_key(key)).toThrow();
    }
  );
});

//  remarks: (07) acquire_lock

describe('infra:cache:acquire_lock', () => {
  //  remarks: (07_01) first access
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID() }])(
    '(07_01) first_access',
    async ({ tb_name, id }) => {
      await expect(cache_service.acquire_lock(tb_name, id)).resolves.toBe(true);
    }
  );
  //  remarks: (07_02) double access
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID() }])(
    '(07_02) double_access',
    async ({ tb_name, id }) => {
      await cache_service.acquire_lock(tb_name, id);
      await expect(cache_service.acquire_lock(tb_name, id)).resolves.toBe(false);
    }
  );
  //  remarks: (07_03) pararel access
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    {
      key_1: { tb_name: 'user', id: randomUUID() },
      key_2: { tb_name: 'user', id: randomUUID() },
    },
    {
      key_1: { tb_name: 'user', id: randomUUID() },
      key_2: { tb_name: 'candidate', id: randomUUID() },
    },
  ])('(07_03) pararrel_access', async ({ key_1, key_2 }) => {
    await cache_service.acquire_lock(key_1['tb_name'], key_1['id']);
    await expect(cache_service.acquire_lock(key_2['tb_name'], key_2['id'])).resolves.toBe(true);
  });
  //  remarks: (07_04) lock overdue time limit
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID(), val: 'locked' }])(
    '(07_04) lock_limit',
    async ({ tb_name, id, val }) => {
      const exist_key = cache_service.create_key(tb_name, id);
      const exist_value = val;
      await cache_service.acquire_lock(tb_name, id, 1);
      expect((redis as RedisClientType).set).toHaveBeenCalledWith(
        `lock:${exist_key}`,
        exist_value,
        { EX: 1, NX: true }
      );
    }
  );
  //  remarks: (07_05) cache overdue time limit
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID(), val: 'locked' }])(
    '(07_05) cache_limit',
    async ({ tb_name, id, val }) => {
      const exist_key = cache_service.create_key(tb_name, id);
      const exist_value = val;
      await cache_service.acquire_lock(tb_name, id);
      expect((redis as RedisClientType).set).toHaveBeenCalledWith(
        `lock:${exist_key}`,
        exist_value,
        { EX: 30, NX: true }
      );
    }
  );
});

//  remarks: (08) release_lock
describe('infra:cache:release_lock', () => {
  //  remarks: (08_01) valid case
  it.each([{ tb_name: 'user', id: randomUUID() }])(
    '(08_01) valid_case',
    async ({ tb_name, id }) => {
      await cache_service.acquire_lock(tb_name, id);
      const new_key = cache_service.create_key(tb_name, id);
      await cache_service.release_lock(new_key);
      expect((redis as RedisClientType).del).toHaveBeenCalledWith(`lock:${tb_name}:${id}`);
    }
  );
});

//  remarks: (09) handle_lock

describe('infra:cache:handle_lock', () => {
  //  remakrs: (09_01) valid case
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID(), promise: jest.fn(async () => 'testing') }])(
    '(09_01) valid_case',
    async ({ tb_name, id, promise }) => {
      const cached_key: string = cache_service.create_key(tb_name, id);
      const lock_key: string = `lock:${cache_service.validate_key(cached_key)}`;
      await expect(cache_service.handle_lock(tb_name, id, promise)).resolves.toBe('testing');
      expect((redis as RedisClientType).del).toHaveBeenCalledWith(lock_key);
    }
  );
  //  remakrs: (09_02) duplicate locks
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([{ tb_name: 'user', id: randomUUID(), promise: jest.fn(async () => 'testing') }])(
    '(09_02) duplicate_lock',
    async ({ tb_name, id, promise }) => {
      await cache_service.acquire_lock(tb_name, id);
      await expect(cache_service.handle_lock(tb_name, id, promise)).rejects.toThrow();
      expect((redis as RedisClientType).del).not.toHaveBeenCalled();
    }
  );
  beforeEach(() => {
    jest.clearAllMocks();
  });
  it.each([
    {
      tb_name: 'user',
      id: randomUUID(),
      promise: jest.fn(async () => {
        throw new Error('task failed');
      }),
    },
  ])('(09_03) task_failed', async ({ tb_name, id, promise }) => {
    const cached_key: string = cache_service.create_key(tb_name, id);
    const lock_key: string = `lock:${cache_service.validate_key(cached_key)}`;
    await expect(cache_service.handle_lock(tb_name, id, promise)).rejects.toThrow('task failed');
    expect((redis as RedisClientType).del).toHaveBeenCalledWith(lock_key);
    await expect(cache_service.acquire_lock(tb_name, id)).resolves.toBe(true);
  });
});
