import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectImageType,
  isSafeProductImageUrl,
  isValidImagePublicId,
} from '../src/lib/image-validation.mjs';

test('detectImageType: JPEG / PNG / WebP magic bytes', () => {
  assert.equal(
    detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])),
    'image/jpeg'
  );
  assert.equal(
    detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])),
    'image/png'
  );
  assert.equal(
    detectImageType(Buffer.from([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')])),
    'image/webp'
  );
});

test('detectImageType: rejects a script renamed to .jpg', () => {
  assert.equal(detectImageType(Buffer.from('<script>alert(1)</script>')), null);
  assert.equal(detectImageType(Buffer.from('not an image at all!!')), null);
  assert.equal(detectImageType(Buffer.alloc(0)), null);
});

test('isSafeProductImageUrl: https and relative paths pass, dangerous URLs fail', () => {
  assert.equal(isSafeProductImageUrl('https://res.cloudinary.com/demo/image/upload/x.jpg'), true);
  assert.equal(isSafeProductImageUrl('/images/burger.jpg'), true);
  assert.equal(isSafeProductImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeProductImageUrl('data:image/png;base64,xxxx'), false);
  assert.equal(isSafeProductImageUrl('https://user:pass@example.com/x.jpg'), false);
  assert.equal(isSafeProductImageUrl('https://localhost:3000/x.jpg'), false);
  assert.equal(isSafeProductImageUrl('https://192.168.1.10/x.jpg'), false);
  assert.equal(isSafeProductImageUrl('http://example.com/x.jpg'), false);
  assert.equal(isSafeProductImageUrl('//evil.com/x.jpg'), false);
});

test('isValidImagePublicId: Cloudinary-style ids only', () => {
  assert.equal(isValidImagePublicId('orderly/products/burger-1'), true);
  assert.equal(isValidImagePublicId('../../etc/passwd'), false);
  assert.equal(isValidImagePublicId('a b'), false);
  assert.equal(isValidImagePublicId(''), false);
});
