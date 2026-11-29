import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { io } from 'socket.io-client';

const BASE = process.env.API_URL || 'http://localhost:4000';

async function post(path, body, token) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

function promote(email) {
  const sql = `UPDATE users SET role = 'shopkeeper' WHERE email = '${email}';`;
  spawnSync('docker', ['exec', 'tryfirst-postgres', 'psql', '-U', 'tryfirst', '-d', 'tryfirst', '-c', sql]);
}

async function makeUser(prefix, shopkeeper) {
  const email = `${prefix}-ws-${Date.now()}@test.com`;
  await post('/auth/signup', { email, password: 'password123' });
  if (shopkeeper) promote(email);
  const login = await post('/auth/login', { email, password: 'password123' });
  return login.data.token;
}

function waitForStockEvent(socket, targetVariantId, expectedStock, timeoutMs = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('stock', handler);
      reject(new Error(`Timed out waiting for stock=${expectedStock} on ${targetVariantId}`));
    }, timeoutMs);

    function handler(payload) {
      if (payload?.variantId === targetVariantId && payload?.stock === expectedStock) {
        clearTimeout(timer);
        socket.off('stock', handler);
        resolve(payload);
      }
    }

    socket.on('stock', handler);
  });
}

test('WebSocket emits stock updates on reserve and cancel', async () => {
  const owner = await makeUser('owner', true);
  const customer = await makeUser('cust', false);

  const shop = await post('/shops', { name: 'WS Shop', address: '1 Socket Way' }, owner);
  assert.equal(shop.status, 201);

  const product = await post(
    '/products',
    {
      name: 'WS Shirt',
      description: 'ws test',
      category: 'shirts',
      shopId: shop.data.id,
      variants: [{ size: 'M', color: 'blue', price: 799, stock: 2 }],
    },
    owner,
  );
  assert.equal(product.status, 201);
  const variantId = product.data.variants[0].id;

  const socket = io(BASE, { transports: ['websocket'] });
  await new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });

  try {
    // 1. Reserve -> stock should drop from 2 to 1
    const reserveEventPromise = waitForStockEvent(socket, variantId, 1);
    const reservation = await post('/reservations', { variantId }, customer);
    assert.equal(reservation.status, 201);
    const reservePayload = await reserveEventPromise;
    assert.deepEqual(reservePayload, { variantId, stock: 1 });

    // 2. Cancel -> stock should return from 1 to 2
    const cancelEventPromise = waitForStockEvent(socket, variantId, 2);
    const cancelRes = await post(`/reservations/${reservation.data.id}/cancel`, {}, customer);
    assert.equal(cancelRes.status, 201);
    const cancelPayload = await cancelEventPromise;
    assert.deepEqual(cancelPayload, { variantId, stock: 2 });
  } finally {
    socket.disconnect();
  }
});
