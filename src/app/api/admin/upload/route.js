import { NextResponse } from 'next/server';
import cloudinary from '@/lib/cloudinary';
import { requireAdmin } from '@/lib/admin-guard';

export const runtime = 'nodejs';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request) {
  try {
    await requireAdmin();

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || typeof file.arrayBuffer !== 'function') {
      return NextResponse.json(
        { message: 'Please select an image.' },
        { status: 400 }
      );
    }

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
    ];

    if (!allowedTypes.includes(file.type)) {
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
