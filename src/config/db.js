const { Pool } = require('pg');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'revenueguard_ai',
  password: 'admin',
  port: 5432,
});

module.exports = pool;