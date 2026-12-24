import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/unit', '<rootDir>/tests/integration'],
  testMatch: ['**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: {
          rootDir: '.',
        },
      },
    ],
  },
  collectCoverageFrom: ['src/**/*.ts', '!src/server.ts', '!src/server.memory.ts'],
  coverageDirectory: 'coverage',
  clearMocks: true,
  verbose: true,
};

export default config;
