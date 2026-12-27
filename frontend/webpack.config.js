const path = require('path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');

module.exports = (_env, argv) => {
  const isProd = argv.mode === 'production';

  return {
    entry: './src/index.jsx',
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProd ? 'assets/v2-[name].[contenthash].js' : 'assets/[name].js',
      chunkFilename: isProd ? 'assets/v2-[id].[contenthash].js' : 'assets/[id].js',
      publicPath: '/',
      clean: true
    },
    optimization: {
      // Workaround: Webpack 5.114.1 default minimizer silently breaks entry execution in production
      minimize: false,
      runtimeChunk: 'single',
      splitChunks: {
        chunks: 'all'
      }
    },
    resolve: {
      extensions: ['.js', '.jsx']
    },
    module: {
      rules: [
        {
          test: /\.(js|jsx)$/,
          exclude: /node_modules/,
          use: 'babel-loader'
        },
        {
          test: /\.css$/i,
          use: [
            isProd ? MiniCssExtractPlugin.loader : 'style-loader',
            'css-loader',
            'postcss-loader'
          ]
        }
      ]
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: './public/index.html',
        title: 'RohiApp — Daily Church Devotional'
      }),
      new CopyWebpackPlugin({
        patterns: [
          { from: 'public/sw.js', to: 'sw.js' },
          { from: 'public/rohi-logo.png', to: 'rohi-logo.png' },
          { from: 'public/icon-192.png', to: 'icon-192.png' },
          { from: 'public/icon-512.png', to: 'icon-512.png' },
          { from: 'public/icon-512-maskable.png', to: 'icon-512-maskable.png' },
          { from: 'public/manifest.json', to: 'manifest.json' },
          { from: 'public/_redirects', to: '_redirects' },
          { from: 'public/_headers', to: '_headers' },
          { from: 'public/media', to: 'media', noErrorOnMissing: true }
        ]
      }),
      new webpack.DefinePlugin({
        'process.env.API_BASE_URL': JSON.stringify(process.env.API_BASE_URL || ''),
        'process.env.GOOGLE_CLIENT_ID': JSON.stringify(process.env.GOOGLE_CLIENT_ID || ''),
        'process.env.FACEBOOK_APP_ID': JSON.stringify(process.env.FACEBOOK_APP_ID || '')
      }),
      ...(isProd
        ? [new MiniCssExtractPlugin({ filename: 'assets/v2-[name].[contenthash].css' })]
        : [])
    ],
    devServer: {
      port: 3000,
      hot: true,
      historyApiFallback: true,
      proxy: [
        {
          context: ['/api', '/uploads'],
          target: 'http://localhost:4000',
          changeOrigin: true
        },
        {
          context: ['/socket.io'],
          target: 'http://localhost:4000',
          ws: true,
          changeOrigin: true
        }
      ]
    }
  };
};
