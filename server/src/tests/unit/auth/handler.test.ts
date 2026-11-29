import { describe, it, expect } from '@jest/globals';
import { validate_new_passwords, validate_password_bcrypt } from '../../../auth/utils/handlers';
import bcrypt from 'bcrypt';

//  Target: (01) validate_new_password

describe('auth:handler:validate_new_passwords', () => {
  //  reamrks: (01_01) accept case, only include pairing without format restriction
  it.each([
    { pw_1: ' ', pw_2: ' ' }, //  remarks: only pairing in here, supposedly banned when creation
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
    { pw_1: ' ' }, //  remarks: only pairing in here, supposedly banned when creation
    { pw_1: '123' },
    { pw_1: '!@#$%^&*(' },
    { pw_1: 'password' },
    { pw_1: 'PASSWORD' },
    { pw_1: 'Password123' },
  ])('02_01:validate_password_bcrypt', async ({ pw_1 }) => {
    //  remarks: sucessful case return null, and keep running
    const hashed: string = await bcrypt.hash(pw_1, 10);
    await expect(validate_password_bcrypt(pw_1, hashed)).resolves.toBe(true);
  });

  //  remarks: (02_02) null type case, either or both password is/are empty.
  it.each([
    { pw_1: null, pw_2: '' },
    { pw_1: '', pw_2: null },
    { pw_1: null, pw_2: null },
  ])('02_02:validate_password_bcrypt', async ({ pw_1, pw_2 }) => {
    //  remarks: sucessful case return null, and keep running
    //  remarksL unable to run bcrypt for null, directly parse into the pairing method.
    await expect(validate_password_bcrypt(pw_1 as string, pw_2 as string)).rejects.toThrow();
  });

  //  remarks: false type check, supposedly unable to process false types by type checks
  it.each([
    { pw_1: ' passoword', pw_2: 'password' },
    { pw_1: 'Passoword', pw_2: 'password' },
    { pw_1: 'PASSWORD', pw_2: 'password' },
    { pw_1: 'password!', pw_2: 'password' },
    { pw_1: 'pasword!', pw_2: 'password' },
    { pw_1: ' ', pw_2: 'password' },
  ])('02_03:validate_password_bcrypt', async ({ pw_1, pw_2 }) => {
    const hashed: string = await bcrypt.hash(pw_2, 10);
    await expect(validate_password_bcrypt(pw_1 as string, hashed as string)).resolves.toBe(false);
  });

  //  remarks: (02_04) unmatched password case, including case sensitive, missing char, wrong password
  it.each([
    { pw_1: '123', pw_2: 123 },
    { pw_1: 'true', pw_2: true },
    { pw_1: 'false', pw_2: false },
  ])('02_04:validate_password_bcrypt', async ({ pw_1, pw_2 }) => {
    //  learnt: use unknown as the interim type, later as string to enable false type input
    await expect(
      validate_password_bcrypt(pw_1 as string, pw_2 as unknown as string)
    ).rejects.toThrow();
  });
});
