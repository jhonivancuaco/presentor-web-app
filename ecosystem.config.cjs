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
        NEXT_DIST_DIR: '.next-staging',
      },
      autorestart: true,
      watch: false,
    },
  ],
};
