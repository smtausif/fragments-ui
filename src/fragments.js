export const imageTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/avif', 'image/gif'];
export const conversionMatrix = {
  'text/plain': ['text/plain'],
  'text/markdown': ['text/markdown', 'text/html', 'text/plain'],
  'text/html': ['text/html', 'text/plain'],
  'text/csv': ['text/csv', 'text/plain', 'application/json'],
  'application/json': ['application/json', 'application/yaml', 'text/plain'],
  'application/yaml': ['application/yaml', 'text/plain'],
  ...Object.fromEntries(imageTypes.map((type) => [type, [...imageTypes]])),
};
export const supportedTypes = Object.keys(conversionMatrix);
export const mimeType = (type) => (type || '').split(';')[0].trim().toLowerCase();
export const isImage = (type) => imageTypes.includes(mimeType(type));
export const conversionFormats = (type) => [...(conversionMatrix[mimeType(type)] || [])];

export function validateContent(content, type) {
  if (!supportedTypes.includes(mimeType(type))) throw new Error('Choose a supported content type.');
  if (isImage(type)) {
    if (!content || content.size === 0) throw new Error('Choose an image file.');
    if (content.type && mimeType(content.type) !== mimeType(type)) {
      throw new Error(`Choose a ${mimeType(type)} file matching the fragment type.`);
    }
    return;
  }
  if (mimeType(type) === 'application/json') {
    try { JSON.parse(content); } catch { throw new Error('Enter valid JSON.'); }
  }
}
