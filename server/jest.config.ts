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
};

export default config;
