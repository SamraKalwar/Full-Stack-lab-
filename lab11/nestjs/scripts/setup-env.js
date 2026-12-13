const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');
const dataDir = path.join(rootDir, 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
  console.log('[setup:env] Created data/ directory for SQLite database storage.');
}

if (!fs.existsSync(envPath)) {
  if (!fs.existsSync(envExamplePath)) {
    console.error('[setup:env] Error: .env.example not found.');
    process.exit(1);
  }
  fs.copyFileSync(envExamplePath, envPath);
  console.log('[setup:env] Created .env from .env.example');
} else {
  console.log('[setup:env] .env already exists. Keeping existing configuration.');
}

console.log('[setup:env] Environment setup complete.');
