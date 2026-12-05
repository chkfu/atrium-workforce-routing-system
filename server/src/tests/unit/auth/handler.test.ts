import { describe, it, expect, jest } from '@jest/globals';
import { Response } from 'express';
import {
  validate_new_passwords,
  validate_prev_passwords,
  validate_password_bcrypt,
  hash_password_bcrypt,
  sign_jwt_token,
  set_cookie_token,
  clear_cookie_token,
  verify_token_jwt,
  access_check_user_exist,
  access_check_password_changed,
  generate_password_reset_token,
} from '../../../auth/utils/handlers';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import path from 'path';
import jwt, { JwtPayload } from 'jsonwebtoken';
import UserService from '../../../auth/service';
import AuthError from '../../../util/errors/AuthError';
import { TUserBase } from '../../../util/types/schema_types';

//  Section: setup dotenv

dotenv.config({ path: path.resolve(__dirname, '../../../../test.env') });

//  Target: (01) validate_new_password

describe('auth:handler:validate_new_passwords', () => {
  //  reamrks: (01_01) accept case, only include pairing without format restriction
  it.each([
    { pw_1: ' ', pw_2: ' ' }, // remarks: only pairing in here, supposedly banned when creation
    { pw_1: '123', pw_2: '123' },
    { pw_1: '!@#$%^&*(', pw_2: '!@#$%^&*(' },
    { pw_1: 'password', pw_2: 'password' },
    { pw_1: 'PASSWORD', pw_2: 'PASSWORD' },
    { pw_1: 'Password123', pw_2: 'Password123' },
  ])('01_01:matched_passwords', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    await expect(validate_new_passwords(pw_1 as string, pw_2 as string)).resolves.toBeUndefined();
  });

  //  remarks: (01_02) null type case, either or both password is/are empty.
  it.each([
    { pw_1: null, pw_2: '' },
    { pw_1: '', pw_2: null },
    { pw_1: null, pw_2: null },
  ])('01_02:unmatched_password:missing', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    //  remarks: added 'as string' for running for testing edge case of empty
    await expect(validate_new_passwords(pw_1 as string, pw_2 as string)).rejects.toThrow(
      '[AuthService] error: new password is missing.'
    );
  });

  //  remarks: (01_03) unmatched password case, including case sensitive, missing char, wrong password
  it.each([
    { pw_1: ' passoword', pw_2: 'password' },
    { pw_1: 'Passoword', pw_2: 'password' },
    { pw_1: 'PASSWORD', pw_2: 'password' },
    { pw_1: 'password!', pw_2: 'password' },
    { pw_1: 'pasword!', pw_2: 'password' },
    { pw_1: ' ', pw_2: 'password' },
  ])('01_03:unmatched_passwords', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    await expect(validate_new_passwords(pw_1 as string, pw_2 as string)).rejects.toThrow(
      '[AuthService] error: password not matched.'
    );
  });

  //  remarks: (01_04) false type check, supposedly unable to process false types by type checks
  it.each([
    { pw_1: '123', pw_2: 123 },
    { pw_1: 'true', pw_2: true },
    { pw_1: 'false', pw_2: false },
  ])('01_04:false_type', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    //  learnt: use unknown as the interim type, later as string to enable false type input
    await expect(
      validate_new_passwords(pw_1 as string, pw_2 as unknown as string)
    ).rejects.toThrow();
  });
});

//  Target: (02) validate_prev_passwords

describe('auth:handler:validate_prev_passwords', () => {
  //  remarks: (02_01) accept case, using hashed and same password
  it.each([
    { pw_1: ' ' }, // remarks: only pairing in here, supposedly banned when creation
    { pw_1: '123' },
    { pw_1: '!@#$%^&*(' },
    { pw_1: 'password' },
    { pw_1: 'PASSWORD' },
    { pw_1: 'Password123' },
  ])('02_01:matched_password', async ({ pw_1 }) => {
    //  remarks: sucessful case return null, and keep running
    const hashed = typeof pw_1 === 'string' ? await bcrypt.hash(pw_1, 10) : pw_1;
    await expect(validate_password_bcrypt(pw_1, hashed)).resolves.toBe(true);
  });

  //  remarks: (02_02) null type case, either or both password is/are empty.
  it.each([
    { pw_1: null, pw_2: '' },
    { pw_1: '', pw_2: null },
    { pw_1: null, pw_2: null },
  ])('02_02:empty_val', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    //  remarksL unable to run bcrypt for null, directly parse into the pairing method.
    await expect(validate_password_bcrypt(pw_1 as string, pw_2 as string)).rejects.toThrow();
  });

  //  remarks: (02_03) unmatched password case, false type check, supposedly unable to process false types by type checks
  it.each([
    { pw_1: ' passoword', pw_2: 'password' },
    { pw_1: 'Passoword', pw_2: 'password' },
    { pw_1: 'PASSWORD', pw_2: 'password' },
    { pw_1: 'password!', pw_2: 'password' },
    { pw_1: 'pasword!', pw_2: 'password' },
    { pw_1: ' ', pw_2: 'password' },
  ])('02_03:unmatched_passwords', async ({ pw_1, pw_2 }) => {
    const hashed = typeof pw_2 === 'string' ? await bcrypt.hash(pw_2, 10) : pw_2;
    await expect(validate_password_bcrypt(pw_1 as string, hashed as string)).resolves.toBe(false);
  });

  //  remarks: (02_04) false type check, including case sensitive, missing char, wrong password
  it.each([
    { pw_1: '123', pw_2: 123 },
    { pw_1: 'true', pw_2: true },
    { pw_1: 'false', pw_2: false },
  ])('02_04:false type', async ({ pw_1, pw_2 }) => {
    //  learnt: use unknown as the interim type, later as string to enable false type input
    await expect(
      validate_password_bcrypt(pw_1 as string, pw_2 as unknown as string)
    ).rejects.toThrow();
  });
});

//  Target: (03) hash_password_bcrypt

describe('auth:handler:hash_password_bcrypt', () => {
  //  remarks (03_01) accept case, matches bcrypt hased version
  it.each([
    { raw_password: 'password' },
    { raw_password: 'Password' },
    { raw_password: 'PASSWORD' },
    { raw_password: '123' },
    { raw_password: '321' },
    { raw_password: '!@#$%^&*()' },
    { raw_password: 'password123' },
    { raw_password: '123!@#$%^&*()' },
    { raw_password: 'password123!@#$%^&*()' },
    { raw_password: 'Password123!@#$%^&*()' },
  ])('03_01:matched_password', async ({ raw_password }) => {
    const hashed =
      typeof raw_password === 'string'
        ? await hash_password_bcrypt(raw_password as string)
        : raw_password;
    await expect(bcrypt.compare(raw_password, hashed as unknown as string)).resolves.toBe(true);
  });

  //  remarks: (03_02) null type case, either or both password is/are empty.
  it.each([{ raw_password: '' }, { raw_password: null }])(
    '03_02:empty_val',
    async ({ raw_password }) => {
      await expect(hash_password_bcrypt(raw_password as string)).rejects.toThrow();
    }
  );

  //  remarks: (03_03) false type, supposedly unable to process false types by type checks
  it.each([
    { raw_password: 123 },
    { raw_password: new Date() },
    { raw_password: true },
    { raw_password: false },
    { raw_password: ['1', '2', '3'] },
    { raw_password: { key_1: 'val_1', key_2: 'val_2' } },
  ])('03_03:false_type', async ({ raw_password }) => {
    await expect(hash_password_bcrypt(raw_password as unknown as string)).rejects.toThrow();
  });
});

//  Target: (04) validate_prev_passwords

describe('auth:handler:validate_prev_passwords', () => {
  //  remarks: (04_01) accept case, matched passwords
  it.each([
    { pw_1: ' ' }, // remarks: only pairing in here, supposedly banned when creation
    { pw_1: '123' },
    { pw_1: '!@#$%^&*(' },
    { pw_1: 'password' },
    { pw_1: 'PASSWORD' },
    { pw_1: 'Password123' },
  ])('04_01:matched_password', async ({ pw_1 }) => {
    const stored = await bcrypt.hash(pw_1, Number(process.env.PASSWORD_SALT_ROUND));
    await expect(
      validate_prev_passwords(pw_1 as string, stored as unknown as string)
    ).resolves.toBeUndefined();
  });

  //  remarks: (04_02) null type case, either or both password is/are empty.
  it.each([
    { pw_1: ' ', pw_2: 'stored_password' }, // remarks: only pairing in here, supposedly banned when creation
    { pw_1: 'stored_password', pw_2: ' ' },
    { pw_1: 'stored_password', pw_2: null },
    { pw_1: null, pw_2: 'stored_password' },
    { pw_1: null, pw_2: null },
  ])('04_02:empty_val', async ({ pw_1, pw_2 }) => {
    const hashed =
      typeof pw_2 === 'string'
        ? await bcrypt.hash(pw_2 as unknown as string, Number(process.env.PASSWORD_SALT_ROUND))
        : pw_2;
    await expect(
      validate_prev_passwords(pw_1 as unknown as string, hashed as unknown as string)
    ).rejects.toThrow();
  });

  //  remarks: (04_03) false type, supposedly unable to process false types by type checks
  it.each([
    { pw_1: 123, pw_2: 'stored_password' },
    { pw_1: new Date(), pw_2: 'stored_password' },
    { pw_1: true, pw_2: 'stored_password' },
    { pw_1: false, pw_2: 'stored_password' },
    { pw_1: ['1', '2', '3'], pw_2: 'stored_password' },
    { pw_1: { key_1: 'val_1', key_2: 'val_2' }, pw_2: 'stored_password' },
  ])('04_03:false_type', async ({ pw_1, pw_2 }) => {
    const hashed =
      typeof pw_2 === 'string'
        ? await bcrypt.hash(pw_2 as unknown as string, Number(process.env.PASSWORD_SALT_ROUND))
        : pw_2;
    await expect(
      validate_prev_passwords(pw_1 as unknown as string, hashed as unknown as string)
    ).rejects.toThrow();
  });
});

//  Target: (05) sign_jwt_token

describe('auth:handler:sign_jwt_token', () => {
  //  remarks: accept case, proper id and date setup
  it.each([
    { id: 1 },
    { id: 100 },
    { id: 1000 },
    { id: Number.MAX_SAFE_INTEGER - 1 },
    { id: Number.MAX_SAFE_INTEGER },
  ])('05_01:valid_id', async ({ id }) => {
    const encode = await sign_jwt_token(id);
    const decode = jwt.verify(encode, process.env.JWT_SECRET as string) as JwtPayload;
    expect(decode.id).toBe(id);
    expect(decode.exp).toBeGreaterThan(decode.iat as number);
    expect(decode.exp).toBeGreaterThan(Math.floor(Date.now()) / 1000);
  });

  //  remarks: invalid id with wrong number
  it.each([{ id: -1 }, { id: 0 }, { id: 0.1 }, { id: Number.MAX_SAFE_INTEGER + 1 }])(
    '05_02:invalid_id',
    async ({ id }) => {
      await expect(sign_jwt_token(id)).rejects.toThrow();
    }
  );

  //  remarks: false type, supposedly unable to process false types by type checks
  it.each([
    { id: '1' },
    { id: '' },
    { id: null },
    { id: true },
    { id: false },
    { id: [1, 2, 3] },
    { id: { id: 1 } },
    { id: new Date(2020, 1, 1) },
  ])('05_03:invalid_id', async ({ id }) => {
    await expect(sign_jwt_token(id as unknown as number)).rejects.toThrow();
  });
});

//  Target: set_cookie_token

describe('auth:handler:set_cookie_token', () => {
  //  remarks: (06_01) accept case, proper input
  it('06_01:valid_token', () => {
    //  learnt: create fake response with { cookie: fake fn()} format
    const res = { cookie: jest.fn() } as unknown as Response;
    const token = sign_jwt_token(1) as unknown as string;
    set_cookie_token(res, token);
    expect(res.cookie).toHaveBeenCalledWith(
      'jwt',
      token,
      expect.objectContaining({
        //  remarks: check whether the cookie setting as what we set
        //  remarks: skipped time as it can be dynamic
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      })
    );
  });

  //  remarks: (06_02) empty values
  it.each([{ token: '' }, { token: null }])('06_02:empty_val', ({ token }) => {
    //  learnt: create fake response with { cookie: fake fn()} format
    const res = {
      cookie: jest.fn(() => {
        throw new Error('err_msg');
      }),
    } as unknown as Response;
    expect(() => set_cookie_token(res, token as unknown as string)).toThrow();
  });
  //  remarks: (06_03) false type
  it.each([
    { token: 123 },
    { token: true },
    { token: false },
    { token: ['1', '2', '3'] },
    { token: { item_1: '1' } },
  ])('06_03:false type', ({ token }) => {
    //  learnt: create fake response with { cookie: fake fn()} format
    const res = {
      cookie: jest.fn(() => {
        throw new Error('err_msg');
      }),
    } as unknown as Response;
    expect(() => set_cookie_token(res, token as unknown as string)).toThrow();
  });
});

//  Target: clear_cookie_token

describe('auth:handler:clear_cookie_token', () => {
  it('(07_01) valid_clear', () => {
    //  remarks: fake response
    //  learnt: the build-in res.clearCookie need to be forged, instead of the empty cookie object
    const clearCookie = jest.fn();
    const res = { clearCookie } as unknown as Response;
    //  remakrs: clean cookie (no token info)
    clear_cookie_token(res);
    //  remarks:
    expect(clearCookie).toHaveBeenCalledWith(
      'jwt',
      expect.objectContaining({
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      })
    );
  });
});

//  Target: verify_token_jwt

describe('auth:handler:verify_token_jwt', () => {
  //  remarks: (08_01) accept case with decoded jwt token matched
  it.each([
    { id: 1 },
    { id: 100 },
    { id: 1000 },
    { id: Number.MAX_SAFE_INTEGER - 1 },
    { id: Number.MAX_SAFE_INTEGER },
  ])('(08_01) valid_case', async ({ id }) => {
    //  remarks: create new token and decoded it immediately
    const input_token = (await sign_jwt_token(id)) as unknown as string;
    const decoded = await verify_token_jwt(input_token);
    //  remarks: matching decoded id with input id
    await expect(decoded.id).toBe(id);
  });

  //  remarks: (08_03) false type
  it.each([{ input_token: '' }, { input_token: null }])(
    '(08_02) empty_vals',
    async ({ input_token }) => {
      //  remarks: matching decoded id with input id
      await expect(verify_token_jwt(input_token as unknown as string)).rejects.toThrow();
    }
  );

  //  remarks: (08_03) unmatched token id
  it.each([
    { id: 1 },
    { id: 100 },
    { id: 1000 },
    { id: Number.MAX_SAFE_INTEGER - 1 },
    { id: Number.MAX_SAFE_INTEGER },
  ])('(08_03) unmatched_id', async ({ id }) => {
    //  remarks: create new token and decoded it immediately
    const input_token = (await sign_jwt_token(42)) as unknown as string;
    const decoded = await verify_token_jwt(input_token);
    //  remarks: matching decoded id with input id
    await expect(decoded.id).not.toBe(id);
  });

  //  remarks: (08_04) false type
  it.each([
    { input_token: 123 },
    { input_token: new Date() },
    { input_token: true },
    { input_token: false },
    { input_token: ['1', '2', '3'] },
    { input_token: { key_1: 'val_1', key_2: 'val_2' } },
  ])('(08_04) unmatched_id', async ({ input_token }) => {
    //  remarks: matching decoded id with input id
    await expect(verify_token_jwt(input_token as unknown as string)).rejects.toThrow();
  });
});

//  Target: access_check_user_exist
describe('auth:handler:access_check_user_exist', () => {
  //  remarks: (09_01) valid case
  it.each([{ id: 1 }])('(09_01) valid case', async ({ id }) => {
    //  remarks: crate virtualised data records
    const fake_user = {
      id: id,
      pw_changed_at: new Date(2024, 1, 1),
      pw_updated_at: new Date(2025, 1, 1),
    };
    const decoded = {
      id: id,
      iat: new Date(2024, 1, 1).getTime() / 1000,
      exp: new Date(2025, 1, 1).getTime() / 1000,
    };
    //  reamrks: create virualised service class and method, through return fake record in mehtod
    const get_record_by_id = jest.fn(async () => fake_user);
    const service_class = { get_record_by_id } as unknown as UserService;
    //  remarks: pairing
    await expect(access_check_user_exist(service_class, decoded)).resolves.toEqual(fake_user);
  });

  //  remarks: (09_02) empty or negatives
  it.each([{ id: null }, { id: -1 }])('(09_02) empty_negatives', async ({ id }) => {
    //  remarks: crate virtualised data records
    const fake_user = {
      id: id,
      pw_changed_at: new Date(2024, 1, 1),
      pw_updated_at: new Date(2025, 1, 1),
    };
    const decoded = {
      id: 1,
      iat: new Date(2024, 1, 1).getTime() / 1000,
      exp: new Date(2025, 1, 1).getTime() / 1000,
    };
    //  reamrks: create virualised service class and method, through return fake record in mehtod
    //  remarks: false values at id did not turn the whole fake user to be falsy, cannot trigger the expected failure
    const get_record_by_id = jest.fn(async (target_id) =>
      String(fake_user.id) === String(target_id) && typeof fake_user == 'number' ? fake_user : null
    );
    const service_class = { get_record_by_id } as unknown as UserService;
    //  remarks: pairing
    await expect(access_check_user_exist(service_class, decoded)).rejects.toThrow();
  });

  //  remarks: (09_03) false type at id
  it.each([{ id: '1' }, { id: true }, { id: false }, { id: [1, 2, 3] }, { id: { id: 1 } }])(
    '(09_03) false_type',
    async ({ id }) => {
      //  remarks: crate virtualised data records
      const fake_user = {
        id: id,
        pw_changed_at: new Date(2024, 1, 1),
        pw_updated_at: new Date(2025, 1, 1),
      };
      const decoded = {
        id: 1,
        iat: new Date(2024, 1, 1).getTime() / 1000,
        exp: new Date(2025, 1, 1).getTime() / 1000,
      };
      //  reamrks: create virualised service class and method, through return fake record in mehtod
      const get_record_by_id = jest.fn(async (target_id) =>
        String(fake_user.id) === String(target_id) && typeof fake_user == 'number'
          ? fake_user
          : null
      );
      const service_class = { get_record_by_id } as unknown as UserService;
      //  remarks: pairing
      await expect(access_check_user_exist(service_class, decoded)).rejects.toThrow();
    }
  );

  //  remarks: (09_04) unmatched id
  it.each([
    { id: 2 },
    { id: 3 },
    { id: Number.MAX_SAFE_INTEGER - 1 },
    { id: Number.MAX_SAFE_INTEGER },
  ])('(09_04) unmatched_id', async ({ id }) => {
    //  remarks: crate virtualised data records
    const fake_user = {
      id: id,
      pw_changed_at: new Date(2024, 1, 1),
      pw_updated_at: new Date(2025, 1, 1),
    };
    const decoded = {
      id: 1,
      iat: new Date(2024, 1, 1).getTime() / 1000,
      exp: new Date(2025, 1, 1).getTime() / 1000,
    };
    //  learnt: create virualised service class and method, through return fake record in method
    const get_record_by_id = jest.fn(async (target_id) =>
      String(fake_user.id) === String(target_id) && typeof fake_user == 'number' ? fake_user : null
    );
    //  learnt: embedded the method back to the empty class
    const service_class = { get_record_by_id } as unknown as UserService;
    //  remarks: pairing
    await expect(access_check_user_exist(service_class, decoded)).rejects.toThrow();
  });
});

//  Target: access_check_password_changed

describe('auth:handler:access_check_password_changed', () => {
  const date_now = Number(Date.now());
  const pace_s = 1000;

  //  remarks: (10_01) access_check_password_changed
  it.each([
    //  1. never change password
    {
      user: {
        id: 1,
        user_changed_at: null,
        user_reset_exp: null,
      },
      decoded: {
        id: 1,
        iat: date_now - pace_s,
        exp: date_now + pace_s,
      },
    },
    //  2. change slightly before the token issued
    {
      user: {
        id: 1,
        user_changed_at: date_now - pace_s - 50,
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },
    //  3. equal in change at and token issue
    {
      user: {
        id: 1,
        user_changed_at: Number(date_now - pace_s),
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },
    //  4. equal in exp at and token exp
    {
      user: {
        id: 1,
        user_changed_at: Number(date_now - pace_s - 500),
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },

    //  5. equal in exp at and token exp
    {
      user: {
        id: 1,
        user_changed_at: Number(Date.now() - pace_s - 500),
        user_reset_exp: Number(Date.now() + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(Date.now() - pace_s),
        exp: Number(Date.now() + pace_s),
      },
    },
  ])('(10_01) valid_case', async ({ user, decoded }) => {
    const fake_user = {
      id: user['id'],
      pw_changed_at: user['user_changed_at'],
      pw_reset_expired: user['user_reset_exp'],
    } as unknown as TUserBase;
    //  reamrks: compulsory element needed, both id and token
    expect(user['id']).toEqual(decoded['id']);
    expect(decoded['id']).toEqual(expect.any(Number));
    expect(decoded['iat']).toEqual(expect.any(Number));
    expect(decoded['exp']).toEqual(expect.any(Number));
    //  remarks: reasonable date assigned
    if (user['user_changed_at']) {
      expect(user.user_changed_at).toBeLessThanOrEqual(decoded['iat']);
    }
    if (user['user_reset_exp']) {
      expect(user['user_reset_exp']).toBeGreaterThanOrEqual(decoded['exp']);
    }
    //  remarks: check result - jwt iat/exp are in seconds (handler does iat * 1000)
    const decoded_s = { ...decoded, iat: decoded.iat / 1000, exp: decoded.exp / 1000 };
    expect(access_check_password_changed(fake_user, decoded_s)).toBeUndefined();
  });

  //  remarks: (10_02) unmatched cases
  it.each([
    //  1. change slightly later the token issued
    {
      user: {
        id: 1,
        user_changed_at: date_now - pace_s + 50,
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },
    //  2. out of range in exp at and token exp
    {
      user: {
        id: 1,
        user_changed_at: Number(date_now - pace_s + 500),
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },
    //  3. out of range in exp at and token exp
    {
      user: {
        id: 1,
        user_changed_at: Number(date_now - pace_s + 500),
        user_reset_exp: Number(date_now + pace_s),
      },
      decoded: {
        id: 1,
        iat: Number(date_now - pace_s),
        exp: Number(date_now + pace_s),
      },
    },
  ])('(10_02) unmatched_vals', async ({ user, decoded }) => {
    const fake_user = {
      id: user['id'],
      pw_changed_at: user['user_changed_at'],
      pw_reset_expired: user['user_reset_exp'],
    } as unknown as TUserBase;
    //  remarks: compulsory token setup requirement
    if (user['user_changed_at']) {
      expect(user.user_changed_at).toBeGreaterThan(decoded['iat']);
    }
    //  learnt: jwt numbers * 1000 times than the Number(date)
    const decoded_s = { ...decoded, iat: decoded.iat / 1000, exp: decoded.exp / 1000 };
    expect(() => access_check_password_changed(fake_user, decoded_s)).toThrow(AuthError);
  });
});

//  Target: generate_password_reset_token

describe('auth:handler:generate_password_reset_token', () => {
  it('(11_01) valid_case', () => {
    //  remarks: only simple method to returned hased string value (random)
    const { reset_token, hashed_token } = generate_password_reset_token();
    expect(typeof reset_token).toEqual('string');
    expect(typeof hashed_token).toEqual('string');
  });
});
