module.exports = {
  apps: [{
    name: 'adez-xmd',
    script: 'index.js',
    interpreter: 'node',
    // No node_args: every relative import in this project carries its .js
    // extension, so the experimental specifier-resolution flag is unnecessary
    // and newer Node builds reject unknown flags — the default resolution is
    // correct everywhere.
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '800M',
    // No error_file/out_file overrides: PM2's default ~/.pm2/logs/adez-xmd-*.log
    // keep startup crashes and runtime errors visible (never pipe to /dev/null —
    // hidden logs made panel deployments undiagnosable).
    merge_logs: false,
    env: {
      NODE_ENV: 'production'
    }
  }]
};
