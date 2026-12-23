const config = {
  projectName: 'taro-app-a2ui-demo',
  date: '2026-12-23',
  designWidth: 750,
  deviceRatio: { 640: 2.34 / 2, 750: 1, 375: 2, 828: 1.81 / 2 },
  sourceRoot: 'src',
  // 按端输出到独立目录，便于同时保留 H5 与微信小程序产物（project.config.json 指向 dist/weapp）。
  outputRoot: `dist/${process.env.TARO_ENV || 'weapp'}`,
  plugins: [],
  defineConstants: {},
  copy: {
    patterns: [
      {
        from: 'src/static/',
        to: `dist/${process.env.TARO_ENV || 'weapp'}/static/`
      }
    ],
    options: {}
  },
  framework: 'react',
  compiler: { type: 'webpack5', prebundle: { enable: false } },
  cache: { enable: false },
  mini: {
    postcss: {
      pxtransform: { enable: true, config: {} },
      url: { enable: true, config: { limit: 1024 } },
      cssModules: { enable: false }
    }
  },
  h5: {
    publicPath: '/',
    staticDirectory: 'static',
    output: {
      filename: 'js/[name].[hash:8].js',
      chunkFilename: 'js/[name].[chunkhash:8].js'
    },
    miniCssExtractPluginOption: {
      ignoreOrder: true,
      filename: 'css/[name].[hash].css',
      chunkFilename: 'css/[name].[chunkhash].css'
    },
    postcss: {
      autoprefixer: { enable: true, config: {} },
      cssModules: { enable: false }
    }
  }
}

module.exports = function (merge) {
  if (process.env.NODE_ENV === 'development') {
    return merge({}, config, require('./dev'))
  }
  return merge({}, config, require('./prod'))
}
