const path = require('path');

module.exports = {
  mode: 'development',
  entry: './src/renderer/index.ts',
  target: 'electron-renderer',
  devtool: 'source-map',
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
    alias: {
      '@': path.resolve(__dirname, 'src/renderer'),
    }
  },
  output: {
    filename: 'renderer.bundle.js',
    path: path.resolve(__dirname, 'dist-ts/renderer'),
  },
};
