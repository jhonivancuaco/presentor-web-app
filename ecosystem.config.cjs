module.exports = {
  apps: [
    {
      name: 'presentor-staging',
      cwd: '/var/public/presentor-web-app',
      script: './node_modules/next/dist/bin/next',
      args: 'start -p 5601',
      env: {
        NODE_ENV: 'production',
        PORT: '5601',
        NEXT_DIST_DIR: '.next',
      },
      autorestart: true,
      watch: false,
    },
    {
      name: 'presentor-staging-compat',
      cwd: '/var/public/presentor-web-app',
      script: './scripts/port-bridge.mjs',
      env: {
        LISTEN_PORT: '5600',
        TARGET_HOST: '127.0.0.1',
        TARGET_PORT: '5601',
      },
      autorestart: true,
      watch: false,
    },
    {
      name: 'presentor-conversion-worker',
      cwd: '/var/public/presentor-web-app',
      script: './node_modules/.bin/tsx',
      args: './scripts/conversion-worker.ts',
      env: {
        NODE_ENV: 'production',
        CONVERSION_POLL_INTERVAL_MS: '15000',
      },
      autorestart: true,
      watch: false,
    },
  ],
};
