//  references: https://www.npmjs.com/package/autocannon
//  terminal CLI: npm run test:load -> both true and false in LOAD STATUS at test_config

//  Attention:
//  1. after test, change enable redis: true (infra/redis/redis.ts) => activate redis
//  2. after test, change load_status: false (util/load_test.ts) => activate rate limiter

import autocannon from 'autocannon';
import dotenv from 'dotenv';
import axios from 'axios';
import path from 'path';
import { writeFile } from 'fs/promises';
import { CACHE_STATUS } from '../../util/config/load_test';

dotenv.config({ path: path.resolve(__dirname, '../../../test.env') });

//  remarks: (01) login for access permission, return jwt token
async function test_login_header(): Promise<string> {
  const res = await axios.post('https://localhost:8080/api/v1/auth/login_user', {
    input: process.env.LOAD_TEST_USER,
    _password: process.env.LOAD_TEST_PW,
  });
  return res.data.token;
}

//  remarks: (02) load test get candidates with token
async function test_get_candidates(token: string): Promise<void> {
  //  remarks: data recording, key as number of connections
  const map_storage: Record<
    string,
    {
      req_total: number;
      req_per_sec: number;
      req_fails: number;
      req_err: number;
      lat_avg: number;
      lat_std: number;
      P25: number;
      P50: number;
      P75: number;
      P99: number;
    }
  > = {};

  for (const step of [1, 25, 50, 75, 100]) {
    const options: autocannon.Options = {
      url: `https://localhost:8080`,
      connections: step,
      pipelining: 1,
      duration: 60,
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      requests: [
        {
          method: 'GET',
          path: `/api/v1/candidates/${Math.floor(Math.random() * 20) + 1}`,
        },
      ],
    };

    const result = await autocannon(options);
    map_storage[`${CACHE_STATUS}-${step}`] = {
      req_total: result.requests.total,
      req_per_sec: result.requests.average,
      req_fails: result.non2xx,
      req_err: result.errors,
      lat_avg: result.latency.mean,
      lat_std: result.latency.stddev,
      P25: result.latency.p25,
      P50: result.latency.p50,
      P75: result.latency.p75,
      P99: result.latency.p99,
    };
  }
  try {
    const json_str = JSON.stringify(map_storage, null, 2);
    const export_dir = path.resolve(
      '../reports',
      `LOAD_TEST_REDIS_${CACHE_STATUS}_${new Date().getFullYear()}_${new Date().getMonth() + 1}_${new Date().getDate()}.json`
    );
    await writeFile(export_dir, json_str, 'utf-8');
  } catch (err) {
    console.error(`[TEST] failed to save load test record, ${err}`);
  }
  console.table(map_storage);
}

//  remarks: main handler
(async function main(): Promise<void> {
  try {
    const token = await test_login_header();
    await test_get_candidates(token);
  } catch (err) {
    console.error('[TESTS] failed to get result from load test.', err);
  }
})();
