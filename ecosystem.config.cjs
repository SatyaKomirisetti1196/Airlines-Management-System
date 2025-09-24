module.exports = {
  apps: [
    {
      name: "airlines-nosql",
      script: "bun run start",
      watch: false,
      env: {
        NODE_ENV: "production",
        PORT: 3000,
      },
    },
  ],
};
