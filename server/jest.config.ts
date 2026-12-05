//  reference:
//  junit version: https://www.npmjs.com/package/jest-junit

import { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  roots: ['<rootDir>/src'],
  testMatch: '**/*.test.ts',
  verbose: true,
  collectCoverage: true,
  coverageReporters: ['text', 'lcov'],
  testEnvironment: 'node',
  collectCoverageFrom: ['src/**/*.ts', '!src/tests/**', '!src/app.ts', '!src/util/**'],
  reporters: [
    'default',
    [
      'jest-junit',
      {
        outputDirectory: 'src/tests/reports',
        outputName: 'report-jest-unit.xml',
      },
    ],
  ],
};

export default config;
