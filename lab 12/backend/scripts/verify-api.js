const assert = require('assert');

const BASE_URL = process.env.API_URL || 'http://localhost:5000';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function run() {
  console.log(`Testing API at ${BASE_URL}...`);

  const health = await request('/api/health');
  assert.strictEqual(health.status, 200, 'Health check should return 200');
  assert.strictEqual(health.body.status, 'ok');
  console.log('✓ GET /api/health');

  const stats = await request('/api/stats');
  assert.strictEqual(stats.status, 200);
  assert.ok(typeof stats.body.total === 'number');
  console.log(`✓ GET /api/stats (total=${stats.body.total})`);

  const categories = await request('/api/categories');
  assert.strictEqual(categories.status, 200);
  assert.ok(Array.isArray(categories.body) && categories.body.length > 0);
  console.log(`✓ GET /api/categories (${categories.body.length} items)`);

  const users = await request('/api/users');
  assert.strictEqual(users.status, 200);
  assert.ok(Array.isArray(users.body) && users.body.length > 0);
  console.log(`✓ GET /api/users (${users.body.length} items)`);

  // Create a task
  const created = await request('/api/tasks', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Verify Lab 12 Full-Stack Flow',
      description: 'Smoke test task created by verify-api.js',
      status: 'todo',
      priority: 'high',
      category_id: categories.body[0].id,
      assignee_id: users.body[0].id,
    }),
  });
  assert.strictEqual(created.status, 201);
  assert.ok(created.body.id);
  console.log(`✓ POST /api/tasks (id=${created.body.id})`);

  // Update status
  const patched = await request(`/api/tasks/${created.body.id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status: 'done' }),
  });
  assert.strictEqual(patched.status, 200);
  assert.strictEqual(patched.body.status, 'done');
  console.log(`✓ PATCH /api/tasks/${created.body.id}/status`);

  // Delete task
  const deleted = await request(`/api/tasks/${created.body.id}`, {
    method: 'DELETE',
  });
  assert.strictEqual(deleted.status, 200);
  assert.strictEqual(deleted.body.deleted, true);
  console.log(`✓ DELETE /api/tasks/${created.body.id}`);

  console.log('All API verification checks passed.');
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
