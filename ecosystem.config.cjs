module.exports = {
  apps: [
    {
      name: 'presentor-production',
      cwd: '/var/public/presentor-web-app',
      script: './node_modules/next/dist/bin/next',
      args: 'start -p 5600',
      env: {
        NODE_ENV: 'production',
        PORT: '5600',
        NEXT_DIST_DIR: '.next-production',
      },
      autorestart: true,
      watch: false,
    },
    {
      name: 'presentor-staging',
      cwd: '/var/public/presentor-web-app',
      script: './node_modules/next/dist/bin/next',
      args: 'dev -p 5601',
      env: {
        NODE_ENV: 'development',
        PORT: '5601',
        NEXT_DIST_DIR: '.next-staging',
      },
      autorestart: true,
      watch: false,
    },
  ],
};
