// Release builds drop console.log/info/debug (keeps warn and error for crash reports)
const isProduction = process.env.NODE_ENV === 'production' || process.env.BABEL_ENV === 'production';

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        alias: {
          '@': './src',
        },
        extensions: [
          '.web.js',
          '.web.jsx',
          '.web.ts',
          '.web.tsx',
          '.js',
          '.jsx',
          '.ts',
          '.tsx',
          '.json',
        ],
      },
    ],
    ...(isProduction ? [['transform-remove-console', { exclude: ['error', 'warn'] }]] : []),
    // Reanimated's plugin must stay last
    'react-native-reanimated/plugin',
  ],
};
