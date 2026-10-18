'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const emptyForm = {
  name: '',
  description: '',
  price: '',
  category: 'Burgers',
  image: '',
  imagePublicId: '',
  isAvailable: true,
  featured: false,
};

const allowedTypes = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
];

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function AdminProductsPage() {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState('');

  // Check admin login and load products.
  const load = useCallback(async () => {
    const auth = await fetch('/api/admin/me');

    if (!auth.ok) {
      router.replace('/admin/login');
      return;
    }

    const res = await fetch('/api/products');
    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Could not load products.');
    }

    setProducts(data.products || []);

    if (data.mode === 'demo') {
      setError(
        'Demo mode: configure MONGODB_URI in .env.local to save or delete products.'
      );
    }
  }, [router]);

  useEffect(() => {
    load().catch((err) => setError(err.message));
  }, [load]);

  // Create and clean up the local image preview URL.
  useEffect(() => {
    if (!selectedFile) {
      setPreview('');
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  // Update text inputs and checkboxes.
  function update(e) {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  // Select an image from the computer.
  function handleImageChange(e) {
    const file = e.target.files?.[0];

    setError('');
    setSuccess('');

    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
      setSelectedFile(null);
      setForm((previous) => ({
        ...previous,
        image: '',
        imagePublicId: '',
      }));

      e.target.value = '';
      setError('Please select a JPG, PNG, WebP or AVIF image.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      setSelectedFile(null);
      setForm((previous) => ({
        ...previous,
        image: '',
        imagePublicId: '',
      }));

      e.target.value = '';
      setError('Image size must be less than 5 MB.');
      return;
    }

    setSelectedFile(file);

    // A new file must be uploaded before saving the product.
    setForm((previous) => ({
      ...previous,
      image: '',
      imagePublicId: '',
    }));
  }

  // Upload the selected image to Cloudinary through the server API.
  async function uploadImage() {
    if (!selectedFile) {
      setError('Please choose an image first.');
      return;
    }

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Image upload failed.');
      }

      if (!data.image || !data.publicId) {
        throw new Error('Upload response is missing image information.');
      }

      setForm((previous) => ({
        ...previous,
        image: data.image,
        imagePublicId: data.publicId,
      }));

      setSuccess('Image uploaded successfully. You can now save the product.');
    } catch (err) {
      setError(err.message || 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  }

  // Save the product after its image has been uploaded.
  async function createProduct(e) {
    e.preventDefault();

    setError('');
    setSuccess('');

    if (!form.image || !form.imagePublicId) {
      setError('Please upload the product image before saving.');
      return;
    }

    setBusy(true);

    try {
      const res = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...form,
          price: Number(form.price),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Could not save product.');
      }

      setForm(emptyForm);
      setSelectedFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      setSuccess('Menu item added successfully.');

      await load();
    } catch (err) {
      setError(err.message || 'Could not save product.');
    } finally {
      setBusy(false);
    }
  }

  // Delete a menu item.
  async function deleteProduct(id) {
    if (!window.confirm('Delete this menu item?')) return;

    setError('');
    setSuccess('');

    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || 'Delete failed.');
      }

      setSuccess('Menu item deleted successfully.');
      await load();
    } catch (err) {
      setError(err.message || 'Delete failed.');
    }
  }

  async function logout() {
    await fetch('/api/admin/logout', {
      method: 'POST',
    });

    router.replace('/admin/login');
    router.refresh();
  }

  return (
    <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-10 md:px-8 md:py-14">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="text-sm font-bold text-orange-700 hover:underline"
          >
            ← View storefront
          </Link>

          <h1 className="mt-3 text-4xl font-black tracking-[-.05em]">
            Menu manager.
          </h1>

          <p className="mt-2 text-sm text-stone-500">
            Add and remove menu items for your restaurant.
          </p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="rounded-full border border-stone-200 bg-white px-5 py-3 text-sm font-bold hover:bg-stone-100"
        >
          Log out
        </button>
      </div>

      {/* Notifications */}
      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          {error}
        </p>
      )}

      {success && (
        <p
          role="status"
          className="mt-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >
          {success}
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[380px_1fr]">
        {/* Add Product Form */}
        <form
          onSubmit={createProduct}
          className="h-fit rounded-3xl border border-stone-200 bg-white p-6"
        >
          <h2 className="text-xl font-black">Add menu item</h2>

          {/* Name */}
          <label
            className="mb-2 mt-5 block text-sm font-bold"
            htmlFor="name"
          >
            Name *
          </label>

          <input
            id="name"
            name="name"
            required
            maxLength={100}
            value={form.name}
            onChange={update}
            className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"
            placeholder="e.g. Classic Beef Burger"
          />

          {/* Description */}
          <label
            className="mb-2 mt-4 block text-sm font-bold"
            htmlFor="description"
          >
            Description
          </label>

          <textarea
            id="description"
            name="description"
            rows={3}
            maxLength={500}
            value={form.description}
            onChange={update}
            className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"
            placeholder="Describe this menu item..."
          />

          {/* Price and Category */}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label
                className="mb-2 block text-sm font-bold"
                htmlFor="price"
              >
                Price (BDT) *
              </label>

              <input
                id="price"
                name="price"
                type="number"
                min="0"
                step="1"
                required
                value={form.price}
                onChange={update}
                className="w-full rounded-xl border border-stone-200 px-3 py-2.5 outline-none focus:border-orange-500"
                placeholder="250"
              />
            </div>

            <div>
              <label
                className="mb-2 block text-sm font-bold"
                htmlFor="category"
              >
                Category *
              </label>

              <select
                id="category"
                name="category"
                value={form.category}
                onChange={update}
                className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 outline-none focus:border-orange-500"
              >
                {[
                  'Burgers',
                  'Pizza',
                  'Sides',
                  'Drinks',
                  'Desserts',
                  'Rice & Meals',
                  'Other',
                ].map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Image Upload */}
          <div className="mt-5">
            <label
              htmlFor="productImage"
              className="mb-2 block text-sm font-bold"
            >
              Product Image *
            </label>

            <div className="rounded-2xl border border-dashed border-stone-300 p-4">
              <input
                ref={fileInputRef}
                id="productImage"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleImageChange}
                className="block w-full text-sm text-stone-600 file:mr-3 file:rounded-full file:border-0 file:bg-orange-50 file:px-4 file:py-2 file:font-bold file:text-orange-700 hover:file:bg-orange-100"
              />

              <p className="mt-2 text-xs text-stone-500">
                JPG, PNG, WebP or AVIF · Maximum 5 MB
              </p>

              {/* Preview */}
              {preview && (
                <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 bg-stone-50 p-3">
                  <img
                    src={preview}
                    alt="Selected product preview"
                    className="h-44 w-full rounded-lg object-contain"
                  />

                  <p className="mt-2 break-all text-xs text-stone-500">
                    {selectedFile?.name}
                  </p>
                </div>
              )}

              {/* Uploaded image status */}
              {form.image && (
                <div className="mt-3 flex items-center gap-2 text-sm font-bold text-green-700">
                  <span aria-hidden="true">✓</span>
                  Image uploaded to Cloudinary
                </div>
              )}

              <button
                type="button"
                onClick={uploadImage}
                disabled={!selectedFile || uploading || busy}
                className="mt-4 w-full rounded-full border border-stone-200 bg-white px-4 py-3 text-sm font-bold hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading ? 'Uploading image…' : 'Upload Image ↑'}
              </button>
            </div>
          </div>

          {/* Availability options */}
          <div className="mt-4 flex flex-wrap gap-5 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="isAvailable"
                checked={form.isAvailable}
                onChange={update}
                className="accent-orange-600"
              />
              Available
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="featured"
                checked={form.featured}
                onChange={update}
                className="accent-orange-600"
              />
              Featured
            </label>
          </div>

          {/* Save */}
          <button
            type="submit"
            disabled={busy || uploading || !form.image}
            className="mt-6 w-full rounded-full bg-orange-600 px-5 py-3.5 text-sm font-extrabold text-white hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save menu item +'}
          </button>

          {!form.image && (
            <p className="mt-3 text-center text-xs text-stone-500">
              Upload an image before saving the menu item.
            </p>
          )}
        </form>

        {/* Current Menu */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-black">Current menu</h2>

            <span className="rounded-full bg-stone-200 px-3 py-1 text-xs font-bold">
              {products.length} items
            </span>
          </div>

          <div className="space-y-3">
            {products.map((product) => (
              <article
                key={product._id}
                className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-3 sm:p-4"
              >
                <img
                  src={product.image}
                  alt={product.name}
                  className="h-16 w-16 rounded-xl object-cover sm:h-20 sm:w-20"
                />

                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-extrabold">
                    {product.name}
                  </h3>

                  <p className="mt-1 text-xs text-stone-500">
                    {product.category} ·{' '}
                    {product.isAvailable === false
                      ? 'Unavailable'
                      : 'Available'}
                    {product.featured ? ' · Featured' : ''}
                  </p>

                  <p className="mt-1 font-black text-orange-700">
                    ৳{Number(product.price).toLocaleString('en-BD')}
                  </p>
                </div>

                {!String(product._id).startsWith('demo-') && (
                  <button
                    type="button"
                    onClick={() => deleteProduct(product._id)}
                    className="rounded-full border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50"
                  >
                    Delete
                  </button>
                )}
              </article>
            ))}

            {!products.length && (
              <div className="rounded-2xl border border-dashed border-stone-300 p-10 text-center text-sm text-stone-500">
                No menu items yet. Add your first item using the form.
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
