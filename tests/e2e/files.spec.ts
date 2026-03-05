import { expect, test, type APIRequestContext } from '@playwright/test';

async function mockLogin(request: APIRequestContext, role: 'BUYER' | 'SELLER' | 'ADMIN' | 'MODERATOR') {
  const response = await request.get(`/api/v1/auth/mock-login?provider=google&role=${role}&returnTo=/`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(302);
}

test.describe('Files API', () => {
  test('seller can upload file and read it back in local mode', async ({ request }) => {
    await mockLogin(request, 'SELLER');

    const plain = 'secret-set-upload-check';
    const contentBase64 = Buffer.from(plain, 'utf-8').toString('base64');
    const uploadResponse = await request.post('/api/v1/files/upload', {
      data: {
        filename: 'check.txt',
        contentBase64,
        contentType: 'text/plain',
      },
    });

    expect(uploadResponse.status()).toBe(200);
    const uploadBody = await uploadResponse.json();
    const fileUrl = uploadBody.file.url as string;
    expect(fileUrl.startsWith('/api/v1/files/')).toBeTruthy();

    const getResponse = await request.get(fileUrl);
    expect(getResponse.status()).toBe(200);
    expect(getResponse.headers()['content-type']).toContain('text/plain');
    expect(await getResponse.text()).toBe(plain);
  });

  test('buyer cannot upload files', async ({ request }) => {
    await mockLogin(request, 'BUYER');
    const uploadResponse = await request.post('/api/v1/files/upload', {
      data: {
        filename: 'forbidden.txt',
        contentBase64: Buffer.from('forbidden', 'utf-8').toString('base64'),
      },
    });

    expect(uploadResponse.status()).toBe(403);
  });
});
