import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../test.env') });

//  remarks: rate limiter cannot across .env and test.env configurations
//  remarks; use utils/ declaration to change manually
//  remarks: LOAD_STATUS true => skip rate limiter (load test only)
export const LOAD_STATUS: boolean = process.env.TEST_ENV_ON?.toLowerCase() === 'true'; // remarks: default as false
//  remarksL cache enabled status
export const CACHE_STATUS: boolean = true; // remarks: default as true
