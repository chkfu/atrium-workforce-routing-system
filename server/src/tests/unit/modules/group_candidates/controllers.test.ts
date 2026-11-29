//  installation reference:
//  https://www.tutorialspoint.com/jest/jest-installation.htm

import { describe, test, it, expect, jest } from '@jest/globals';
import request from 'supertest';
import app from '../../../../app';
import { rate_restriction } from '../../../../infra/middlewares/rate_limiter';
import { NextFunction } from 'express';

//  Section: setup fake reids rate limiter

//  learnt: reids not call when server not running in test process, lead to failures
//  learnt: jest.mock() replace the a modules with the fake ver, exclude its impact during testing
jest.mock('../../infra/middlewares/rate_limiter', () => {
  rate_restriction: (req: Request, res: Response, next: NextFunction) => next();
  rate_limiter: jest.fn();
});

//  test modules/group/candidates/controller
describe('case: exclude ', () => {
  it('', async () => {
    const res = await request(app).get('/api/v1/candidates');
    expect(res.status).toBe(401);
  });
});
