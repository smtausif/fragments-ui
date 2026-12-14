import test from 'node:test';
import assert from 'node:assert/strict';
import { supportedTypes, conversionFormats, mimeType, isImage, validateContent } from '../src/fragments.js';

const textMatrix = {
  'text/plain': ['text/plain'],
  'text/markdown': ['text/markdown', 'text/html', 'text/plain'],
  'text/html': ['text/html', 'text/plain'],
  'text/csv': ['text/csv', 'text/plain', 'application/json'],
  'application/json': ['application/json', 'application/yaml', 'text/plain'],
  'application/yaml': ['application/yaml', 'text/plain'],
};
const images = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'];

test('offers exactly the eleven supported fragment types', () => {
  assert.deepEqual(supportedTypes, [...Object.keys(textMatrix), ...images]);
});
for (const [type, formats] of Object.entries(textMatrix)) {
  test(`${type} offers exactly the backend conversion matrix`, () => {
    assert.deepEqual(conversionFormats(`${type}; charset=utf-8`), formats);
    assert.equal(isImage(type), false);
  });
}
for (const type of images) {
  test(`${type} supports all five image formats and requires a matching image file`, () => {
    assert.deepEqual(conversionFormats(type), images);
    assert.equal(isImage(type), true);
    assert.doesNotThrow(() => validateContent(new File(['image-data'], 'image', { type }), type));
    assert.throws(() => validateContent(undefined, type), /Choose an image/);
    assert.throws(() => validateContent(new File([], 'image', { type }), type), /Choose an image/);
    assert.throws(() => validateContent(new File(['image-data'], 'image', { type: 'text/plain' }), type), /matching/);
  });
}

test('permits file types omitted by a browser while keeping the chosen Content-Type', () => {
  assert.doesNotThrow(() => validateContent(new File(['bytes'], 'pixel.avif'), 'image/avif'));
});
test('validates JSON while permitting empty plain text and valid other text types', () => {
  assert.doesNotThrow(() => validateContent('{"message":"hello"}', 'application/json; charset=utf-8'));
  assert.throws(() => validateContent('{invalid', 'application/json'), /valid JSON/);
  assert.doesNotThrow(() => validateContent('', 'text/plain'));
  assert.doesNotThrow(() => validateContent('name: value', 'application/yaml'));
  assert.throws(() => validateContent('content', 'image/svg+xml'), /supported/);
  assert.equal(mimeType('TEXT/PLAIN; charset=UTF-8'), 'text/plain');
  assert.deepEqual(conversionFormats('text/xml'), []);
});
