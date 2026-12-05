//  references: https://www.npmjs.com/package/autocannon
//  terminal CLI: npm run test:stress -> both true and false in LOAD STATUS at test_config

//  Attention:
//  1. after test, change enable redis: true (infra/redis/redis.ts) => activate redis
//  2. after test, change stress_status: false (util/stress_test.ts) => activate rate limiter

import autocannon from 'autocannon';
import dotenv from 'dotenv';
import axios from 'axios';
import path from 'path';
import { writeFile } from 'fs/promises';
import { CACHE_STATUS } from '../../util/config/stress_test';

dotenv.config({ path: path.resolve(__dirname, '../../../test.env') });

//  remarks: (01) login for access permission, return jwt token
async function test_login_header(): Promise<string> {
  const res = await axios.post('https://localhost:8080/api/v1/auth/login_user', {
    input: process.env.LOAD_TEST_USER,
    _password: process.env.LOAD_TEST_PW,
  });
  return res.data.token;
}

//  remarks: (02) stress test get candidates with token
async function test_get_candidates(token: string): Promise<void> {
  //  remarks: data recording, key as number of connections
  const map_storage: Record<string, { result_per_sec: number; P75: number; P99: number }> = {};

  for (const step of [1, 25, 50, 75, 100]) {
    const options: autocannon.Options = {
      url: 'https://localhost:8080/api/v1/candidates/20',
      connections: step,
      pipelining: 1,
      duration: 60,
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    };

    const result = await autocannon(options);
    map_storage[`${CACHE_STATUS}-${step}`] = {
      result_per_sec: result.requests.average,
      P75: result.latency.p75,
      P99: result.latency.p99,
    };
  }
  try {
    const json_str = JSON.stringify(map_storage, null, 2);
    const export_dir = path.resolve(__dirname, `STRESS_TEST_REDIS_${CACHE_STATUS}.json`);
    await writeFile(export_dir, json_str, 'utf-8');
  } catch (err) {
    console.error(`[TEST] failed to save stress test record, ${err}`);
  }
  console.table(map_storage);
}

//  remarks: main handler
(async function main(): Promise<void> {
  try {
    const token = await test_login_header();
    await test_get_candidates(token);
  } catch (err) {
    console.error('[TESTS] failed to get result from stress test.', err);
  }
})();
