/**
 * PM2 Ecosystem Configuration for Next.js (Ubuntu + Nginx)
 *
 * Usage:
 *   pm2 start ecosystem.config.js
 *   pm2 reload ecosystem.config.js --update-env
 *   pm2 save
 */
module.exports = {
  apps: [
    {
      name: "dang-ky-de-tai",
      cwd: __dirname,
      script: "./node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3333",
      // Bắt buộc chạy 1 instance (fork mode) để giữ khóa đồng bộ withDbLock khi đọc/ghi data/*.json
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 5000,
      env: {
        NODE_ENV: "production",
        PORT: 3333,
      },
      out_file: "./logs/pm2-out.log",
      error_file: "./logs/pm2-error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
