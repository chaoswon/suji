module.exports = {
  env: {
    NODE_ENV: '"development"',
    TARO_APP_API_BASE: '"https://suji.chaoswon.club/api"',
  },
  mini: {
    postcss: {
      pxtransform: {
        enable: true,
        config: {},
      },
    },
  },
};
