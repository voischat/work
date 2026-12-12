export const babelOptions = {
  babelrc: false,
  browserslistConfigFile: false,
  configFile: false,
  sourceType: 'module',
  presets: [
    ['babel-preset-solid', { moduleName: '@opentui/solid', generate: 'universal' }],
    ['@babel/preset-typescript', {}],
  ],
}
