import { NextResponse } from 'next/server';
import cloudinary from '@/lib/cloudinary';
import { requireAdmin } from '@/lib/admin-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { ALLOWED_IMAGE_TYPES, detectImageType } from '@/lib/image-validation.mjs';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request) {
  try {
    await requireAdmin();

    // H5: uploads had no rate limit. 20 uploads / 10 min per IP is plenty
    // for a human admin and stops bulk abuse of the Cloudinary account.
    // Fail closed (503) when the limiter itself is unavailable, like the
    // login and order routes do.
    let uploadLimit;
    try {
      uploadLimit = await checkRateLimit(request, 'upload');
    } catch (error) {
      console.error('Upload rate limiter unavailable:', error);
      return NextResponse.json(
        { message: 'Upload service temporarily unavailable.' },
        { status: 503 }
      );
    }
    if (!uploadLimit.success) {
      return NextResponse.json(
        { message: 'Too many uploads. Please try again later.' },
        { status: 429, headers: { 'Retry-After': String(uploadLimit.retryAfter) } }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { message: 'Please select an image.' },
        { status: 400 }
      );
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { message: 'Upload a JPG, PNG, WebP or AVIF image.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { message: 'Image size must be less than 5 MB.' },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // SECURITY: `file.type` is supplied by the browser and can be spoofed
    // (e.g. rename a script / SVG / executable to .jpg). Decide the real
    // type from the file's magic bytes, and reject it when the bytes do
    // not match the claimed type.
    const detectedType = detectImageType(buffer);
    if (!detectedType || detectedType !== file.type) {
      return NextResponse.json(
        { message: 'That file is not a valid JPG, PNG, WebP or AVIF image.' },
        { status: 400 }
      );
    }

    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: 'orderly/products',
          resource_type: 'image',
        },
        (error, uploadedImage) => {
          if (error) {
            reject(error);
          } else {
            resolve(uploadedImage);
          }
        }
      );

      stream.end(buffer);
    });

    return NextResponse.json(
      {
        success: true,
        image: result.secure_url,
        publicId: result.public_id,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Image upload error:', error);

    const unauthorized =
      error.message === 'UNAUTHORIZED';

    return NextResponse.json(
      {
        message: unauthorized
          ? 'Admin authentication required.'
          : 'Image upload failed. Please try again.',
      },
      { status: unauthorized ? 401 : 500 }
    );
  }
}
