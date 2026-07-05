// Demo handler: pretend to resize an image.
module.exports = async function resizeImage(payload) {
  const { imageUrl, width, height } = payload || {};
  if (!imageUrl) throw new Error('resizeImage: "imageUrl" is required in payload');

  await new Promise((resolve) => setTimeout(resolve, 800));
  return {
    originalUrl: imageUrl,
    resizedTo: `${width || 300}x${height || 300}`,
    outputUrl: `${imageUrl}?resized=${width || 300}x${height || 300}`,
  };
};
