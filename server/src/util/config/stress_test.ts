//  remarks: rate limiter cannot across .env and test.env configurations
//  remarks; use utils/ declaration to change manually
//  remarks: STRESS_STATUS true => skip rate limiter (stress test only)
export const STRESS_STATUS: boolean = false;  // remarks: default as false
//  remarksL cache enabled status
export const CACHE_STATUS: boolean = true;  // remarks: default as true
