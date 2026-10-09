module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: 'src',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  // @nestjs/* ships ESM; transform them instead of ignoring node_modules wholesale.
  transformIgnorePatterns: ['/node_modules/(?!(@nestjs|rxjs|typeorm|@nodelib))'],
  collectCoverageFrom: ['**/*.(t|j)s'],
  coverageDirectory: '../coverage',
  testEnvironment: 'node',
};
