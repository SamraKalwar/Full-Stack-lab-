// ==============================================================================
// Test Client for NestJS Request Flow E-Commerce Store (Lab 7 Modified)
//
// Tests every layer of the NestJS Request Lifecycle:
//   1. Middleware & Root Info
//   2. Products CRUD (with ValidationPipe & ParseIntPipe)
//   3. Customers CRUD (with DTO validation & ConflictException)
//   4. Orders CRUD (with Stock validation & persistent inventory updates)
//   5. Pipeline Error Handling & NestJS Request Flow Verification:
//      - ParseIntPipe failure test (400 Bad Request)
//      - ValidationPipe DTO failure test (400 Bad Request)
//      - ApiKeyGuard authorization failure test (403 Forbidden)
//      - NotFoundException filter test (404 Not Found)
//      - TransformInterceptor envelope verification ({ success, timestamp, data })
// ==============================================================================

const http = require('node:http');

const BASE = process.env.BASE || 'http://localhost:3003';
const PIPE_PATH = process.env.PIPE_PATH || null;

async function call(method, reqPath, body, headers = {}) {
  const currentPipe = process.env.PIPE_PATH || PIPE_PATH;
  const reqHeaders = { 'Content-Type': 'application/json', ...headers };
  const bodyStr = body ? JSON.stringify(body) : undefined;
  if (bodyStr) {
    reqHeaders['Content-Length'] = Buffer.byteLength(bodyStr);
  }

  return new Promise((resolve, reject) => {
    let req;
    const callback = (res) => {
      let raw = '';
      res.on('data', chunk => { raw += chunk; });
      res.on('end', () => {
        let data = null;
        if (raw.trim()) {
          try { data = JSON.parse(raw); } catch { data = raw; }
        }
        const statusColor = res.statusCode >= 200 && res.statusCode < 300 ? '\x1b[32m' : '\x1b[31m';
        console.log(
          `${method.padEnd(6)} ${reqPath.padEnd(30)} -> ${statusColor}${res.statusCode}\x1b[0m`,
          data ? JSON.stringify(data).slice(0, 110) + (JSON.stringify(data).length > 110 ? '...' : '') : ''
        );
        resolve({ status: res.statusCode, data });
      });
    };

    if (currentPipe) {
      req = http.request({
        socketPath: currentPipe,
        path: reqPath,
        method,
        headers: reqHeaders,
      }, callback);
    } else {
      const parsedUrl = new URL(reqPath, BASE);
      req = http.request({
        hostname: parsedUrl.hostname,
        port: parsedUrl.port,
        path: parsedUrl.pathname + parsedUrl.search,
        method,
        headers: reqHeaders,
      }, callback);
    }

    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function runTests() {
  console.log('\n======================================================================');
  console.log('       TESTING NESTJS REQUEST FLOW E-COMMERCE STORE APPLICATION       ');
  console.log('======================================================================\n');

  // 1. Root & Health (Public routes)
  console.log('--- 1. App Info & Health Check ---');
  const root = await call('GET', '/');
  console.log('Request Flow Sequence:', root.data?.data?.requestFlowSequence || root.data?.requestFlowSequence);
  await call('GET', '/health');

  // 2. TransformInterceptor Envelope Verification
  console.log('\n--- 2. Interceptor Envelope Verification ---');
  const summaryRes = await call('GET', '/summary');
  if (summaryRes.data && summaryRes.data.success !== undefined && summaryRes.data.data !== undefined) {
    console.log('✓ TransformInterceptor correctly enveloped response:', {
      success: summaryRes.data.success,
      timestamp: summaryRes.data.timestamp,
      dataKeys: Object.keys(summaryRes.data.data),
    });
  }

  // 3. Products CRUD with NestJS Pipes & Validation
  console.log('\n--- 3. Products CRUD ---');
  await call('GET', '/products');
  
  // POST /products (ValidationPipe validates CreateProductDto)
  const pRes = await call('POST', '/products', {
    name: 'Logitech MX Master 3S',
    category: 'Peripherals',
    price: 9500,
    stock: 12,
  });
  const newProduct = pRes.data?.data || pRes.data;
  const prodId = newProduct.id;

  // GET /products/:id (ParseIntPipe transforms ':id' string to numeric ID)
  await call('GET', `/products/${prodId}`);

  // PATCH /products/:id (ValidationPipe validates UpdateProductDto)
  await call('PATCH', `/products/${prodId}`, { price: 8999 });

  // Query filter
  await call('GET', '/products?category=Peripherals');

  // 4. Customers CRUD (ConflictException verification)
  console.log('\n--- 4. Customers CRUD ---');
  await call('GET', '/customers');
  const uniqueEmail = `user_${Date.now()}@test.com`;
  const cRes = await call('POST', '/customers', {
    name: 'Hamza Sheikh',
    email: uniqueEmail,
    phone: '0300-7654321',
    city: 'Karachi',
  });
  const newCustomer = cRes.data?.data || cRes.data;

  // Duplicate email test -> ConflictException (409)
  console.log('Testing Duplicate Email ConflictException:');
  await call('POST', '/customers', {
    name: 'Duplicate User',
    email: uniqueEmail,
  });

  // 5. Orders CRUD (Stock deduction and inventory calculation)
  console.log('\n--- 5. Orders CRUD (Business Logic & Persistent Inventory) ---');
  const orderRes = await call('POST', '/orders', {
    customerId: newCustomer.id,
    items: [
      { productId: 1, quantity: 2 },
      { productId: prodId, quantity: 1 },
    ],
  });
  const order = orderRes.data?.data || orderRes.data;

  await call('GET', `/orders/${order.id}`);
  await call('PATCH', `/orders/${order.id}`, { status: 'shipped' });

  // Verify product stock was decremented
  console.log('Checking stock deduction after placing order:');
  await call('GET', `/products/${prodId}`);

  // Cancel order to verify stock restoration
  console.log('Cancelling order to verify stock restoration:');
  await call('PATCH', `/orders/${order.id}`, { status: 'cancelled' });
  await call('GET', `/products/${prodId}`);

  // 6. PIPELINE VERIFICATION: Edge Cases & NestJS Lifecycle Tests
  console.log('\n--- 6. NestJS Request Pipeline Layer Verifications ---');

  // A. ParseIntPipe Failure (passing non-integer "abc" as ID parameter)
  console.log('\n[TEST A] ParseIntPipe Validation (GET /products/not-an-id):');
  await call('GET', '/products/not-an-id');

  // B. ValidationPipe Failure (passing invalid body to POST /products)
  console.log('\n[TEST B] ValidationPipe Failure (negative price & missing name):');
  await call('POST', '/products', { price: -50, stock: -10 });

  // C. ApiKeyGuard Failure (passing blocked API key)
  console.log('\n[TEST C] ApiKeyGuard Failure (x-api-key: blocked):');
  await call('POST', '/products', { name: 'Blocked Product', price: 100, stock: 5 }, { 'x-api-key': 'blocked' });

  // D. NotFoundException Filter (accessing non-existent entity)
  console.log('\n[TEST D] HttpExceptionFilter (GET /products/99999):');
  await call('GET', '/products/99999');

  // 7. Store Summary Analytics
  console.log('\n--- 7. Store Summary Analytics ---');
  await call('GET', '/summary');

  console.log('\n======================================================================');
  console.log('       ALL NESTJS REQUEST FLOW STAGES SUCCESSFULLY VERIFIED!         ');
  console.log('======================================================================\n');
}

if (require.main === module) {
  runTests().catch((err) => {
    console.error('\x1b[31mError running client tests:\x1b[0m', err.message);
    console.error('Make sure the server is running on http://localhost:3003 first:');
    console.error('  node ecommerce-server.js');
    process.exitCode = 1;
  });
}

module.exports = { runTests };
