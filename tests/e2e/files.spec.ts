import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('Files API', () => {
  const onePxPng = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAoMBgD6nxs4AAAAASUVORK5CYII=',
    'base64',
  );

  test('seller can upload image and get generated variants', async ({ request }) => {
    await mockLogin(request, 'SELLER');

    const uploadResponse = await request.post('/api/v1/files/upload', {
      multipart: {
        file: {
          name: 'check.png',
          mimeType: 'image/png',
          buffer: onePxPng,
        },
      },
    });

    expect(uploadResponse.status()).toBe(200);
    const uploadBody = await uploadResponse.json();
    const fileUrl = uploadBody.file.url as string;
    expect(fileUrl.startsWith('/api/v1/files/')).toBeTruthy();
    expect(uploadBody.file.variants.thumb.url.startsWith('/api/v1/files/')).toBeTruthy();
    expect(uploadBody.file.variants.medium.url.startsWith('/api/v1/files/')).toBeTruthy();

    const getResponse = await request.get(fileUrl);
    expect(getResponse.status()).toBe(200);
    expect(getResponse.headers()['content-type']).toContain('image/');
  });

  test('buyer cannot upload files', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const uploadResponse = await request.post('/api/v1/files/upload', {
      multipart: {
        file: {
          name: 'forbidden.png',
          mimeType: 'image/png',
          buffer: onePxPng,
        },
      },
    });

    expect(uploadResponse.status()).toBe(403);
  });

  test('seller cannot upload non-image files', async ({ request }) => {
    await mockLogin(request, 'SELLER');
    const uploadResponse = await request.post('/api/v1/files/upload', {
      multipart: {
        file: {
          name: 'forbidden.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('forbidden', 'utf-8'),
        },
      },
    });

    expect(uploadResponse.status()).toBe(422);
  });
});
