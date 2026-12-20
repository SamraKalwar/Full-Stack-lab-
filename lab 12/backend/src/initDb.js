require('dotenv').config();
const { initDatabase, closeDb } = require('./db');

async function main() {
  try {
    const path = await initDatabase({ seed: true });
    console.log(`Database initialized and seeded at: ${path}`);
  } catch (err) {
    console.error('Database initialization failed:', err);
    process.exitCode = 1;
  } finally {
    await closeDb();
  }
}

main();
