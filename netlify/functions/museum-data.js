// netlify/functions/museum-data.js
import { getStore } from '@netlify/blobs';

const headers = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, x-admin-key',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Cache-Control': 'no-store'
};

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  try {
    const store = getStore('museum-shared-data');

    // Khách mở web -> Tải dữ liệu mới nhất về
    if (event.httpMethod === 'GET') {
      const data = await store.get('catalog', { type: 'json' });
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(data || { empty: true })
      };
    }

    // Chủ sở hữu lưu thay đổi -> Ghi đè lên Cloud
    if (event.httpMethod === 'POST') {
      const adminKey = event.headers['x-admin-key'] || event.headers['X-Admin-Key'];
      const expectedPwd = process.env.ADMIN_PASSWORD || 'nhom7';
      if (adminKey !== expectedPwd) {
        return {
          statusCode: 401,
          headers,
          body: JSON.stringify({ error: 'Không có quyền ghi dữ liệu.' })
        };
      }

      const payload = JSON.parse(event.body || '{}');
      if (!Array.isArray(payload.artifacts)) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ error: 'Dữ liệu không hợp lệ.' })
        };
      }

      await store.setJSON('catalog', {
        updatedAt: Date.now(),
        artifacts: payload.artifacts,
        scannedWalls: payload.scannedWalls || [],
        scannedPaths: payload.scannedPaths || [],
        displayCases: payload.displayCases || []
      });

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, updatedAt: Date.now() })
      };
    }

    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  } catch (err) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: err.message || 'Lỗi lưu trữ Cloud.' })
    };
  }
};