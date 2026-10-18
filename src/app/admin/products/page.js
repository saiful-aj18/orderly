'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Store,
  Trash2,
  X,
} from 'lucide-react';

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

const inputClass =
  'w-full rounded-xl border border-stone-200 bg-white px-3.5 py-3 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-orange-500 focus:ring-4 focus:ring-orange-500/10';

export default function AdminProductsPage() {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState('');

  const isEditing = Boolean(editingId);

  // Load products and verify the admin session.
  const load = useCallback(async () => {
    const auth = await fetch('/api/admin/me', {
      cache: 'no-store',
    });

    if (auth.status === 401 || auth.status === 403) {
      router.replace('/admin/login');
      return;
    }

    if (!auth.ok) {
      throw new Error('Could not verify admin session.');
    }

    const res = await fetch('/api/products', {
      cache: 'no-store',
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Could not load products.');
    }

    setProducts(data.products || []);

    if (data.mode === 'demo') {
      setError(
        'Demo mode: configure MONGODB_URI to save product changes.'
      );
    }
  }, [router]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);

      try {
        await load();
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load products.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [load]);

  // Create a local preview when a new image is selected.
  useEffect(() => {
    if (!selectedFile) return;

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreview(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  function update(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }));
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0];

    setError('');
    setSuccess('');

    if (!file) return;

    if (!allowedTypes.includes(file.type)) {
      event.target.value = '';
      setSelectedFile(null);
      setPreview('');
      setForm((current) => ({
        ...current,
        image: '',
        imagePublicId: '',
      }));

      setError('Choose a JPG, PNG, WebP or AVIF image.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      event.target.value = '';
      setSelectedFile(null);
      setPreview('');
      setForm((current) => ({
        ...current,
        image: '',
        imagePublicId: '',
      }));

      setError('Image size must be less than 5 MB.');
      return;
    }

    setSelectedFile(file);

    // The newly selected file must be uploaded before saving.
    setForm((current) => ({
      ...current,
      image: '',
      imagePublicId: '',
    }));
  }

  async function uploadImage() {
    if (!selectedFile) {
      setError('Please select an image first.');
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

      if (res.status === 401 || res.status === 403) {
        router.replace('/admin/login');
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || 'Image upload failed.');
      }

      if (!data.image || !data.publicId) {
        throw new Error('Image upload response is incomplete.');
      }

      setForm((current) => ({
        ...current,
        image: data.image,
        imagePublicId: data.publicId,
      }));

      setSuccess('Image uploaded. You can now save the product.');
    } catch (err) {
      setError(err.message || 'Could not upload image.');
    } finally {
      setUploading(false);
    }
  }

  function resetForm() {
    setForm(emptyForm);
    setEditingId(null);
    setSelectedFile(null);
    setPreview('');
    setError('');
    setSuccess('');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function editProduct(product) {
    setError('');
    setSuccess('');

    setEditingId(product._id);

    setForm({
      name: product.name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      category: product.category || 'Other',
      image: product.image || '',
      imagePublicId: product.imagePublicId || '',
      isAvailable:
        product.isAvailable !== undefined
          ? product.isAvailable
          : product.available !== false,
      featured: Boolean(product.featured),
    });

    setSelectedFile(null);
    setPreview(product.image || '');

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // Create a product or update the currently edited product.
  async function saveProduct(event) {
    event.preventDefault();

    setError('');
    setSuccess('');

    if (!form.name.trim() || !form.category.trim()) {
      setError('Product name and category are required.');
      return;
    }

    if (
      form.price === '' ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      setError('Enter a valid product price.');
      return;
    }

    if (!form.image) {
      setError('Please upload a product image before saving.');
      return;
    }

    setBusy(true);

    try {
      const res = await fetch(
        isEditing ? `/api/products/${editingId}` : '/api/products',
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: form.name.trim(),
            description: form.description.trim(),
            price: Number(form.price),
            category: form.category,
            image: form.image,
            imagePublicId: form.imagePublicId,
            isAvailable: form.isAvailable,
            featured: form.featured,
          }),
        }
      );

      const data = await res.json();

      if (res.status === 401 || res.status === 403) {
        router.replace('/admin/login');
        return;
      }

      if (!res.ok) {
        throw new Error(
          data.message ||
            `Could not ${isEditing ? 'update' : 'create'} product.`
        );
      }

      const wasEditing = isEditing;

      resetForm();

      setSuccess(
        wasEditing
          ? 'Product updated successfully.'
          : 'Menu item added successfully.'
      );

      await load();
    } catch (err) {
      setError(err.message || 'Could not save product.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct(id) {
    const confirmed = window.confirm(
      'Are you sure you want to delete this menu item?'
    );

    if (!confirmed) return;

    setError('');
    setSuccess('');
    setDeletingId(id);

    try {
      const res = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
      });

      const data = await res.json();

      if (res.status === 401 || res.status === 403) {
        router.replace('/admin/login');
        return;
      }

      if (!res.ok) {
        throw new Error(data.message || 'Could not delete product.');
      }

      if (editingId === id) {
        resetForm();
      }

      setSuccess('Menu item deleted successfully.');
      await load();
    } catch (err) {
      setError(err.message || 'Delete failed.');
    } finally {
      setDeletingId('');
    }
  }

  async function logout() {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
      });
    } finally {
      router.replace('/admin/login');
      router.refresh();
    }
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-stone-900">
      {/* Header */}
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-orange-600 text-white shadow-lg shadow-orange-600/20">
              <Store size={23} />
            </span>

            <div>
              <p className="text-lg font-black tracking-tight">
                Orderly Kitchen
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-stone-500">
                Admin workspace
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin"
              className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-orange-700"
            >
              <LayoutDashboard size={17} />
              Dashboard
            </Link>

            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold transition hover:bg-stone-50"
            >
              <ArrowUpRight size={17} />
              Storefront
            </Link>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut size={17} />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        {/* Page heading */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.2em] text-orange-600">
              Restaurant management
            </p>

            <h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">
              Products & Menu<span className="text-orange-600">.</span>
            </h1>

            <p className="mt-2 text-sm text-stone-500 sm:text-base">
              Manage your menu, prices, images and availability.
            </p>
          </div>

          <button
            type="button"
            onClick={async () => {
              setError('');
              setLoading(true);

              try {
                await load();
              } catch (err) {
                setError(err.message || 'Refresh failed.');
              } finally {
                setLoading(false);
              }
            }}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold shadow-sm transition hover:bg-stone-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>

        {/* Alerts */}
        {error && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <X size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
            <p>{success}</p>
          </div>
        )}

        {/* Main layout */}
        <div className="mt-8 grid items-start gap-8 xl:grid-cols-[390px_minmax(0,1fr)]">
          {/* Product form */}
          <section
            id="product-form"
            className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm"
          >
            <div className="border-b border-stone-100 px-6 py-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-orange-700">
                  {isEditing ? <Pencil size={19} /> : <Plus size={20} />}
                </span>

                <div>
                  <h2 className="text-lg font-black">
                    {isEditing ? 'Edit menu item' : 'Add menu item'}
                  </h2>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {isEditing
                      ? 'Update the selected product details.'
                      : 'Add a new item to your restaurant menu.'}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={saveProduct} className="space-y-4 p-6">
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-sm font-bold"
                >
                  Product name *
                </label>
                <input
                  id="name"
                  name="name"
                  required
                  maxLength={100}
                  value={form.name}
                  onChange={update}
                  className={inputClass}
                  placeholder="Classic Beef Burger"
                />
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="mb-2 block text-sm font-bold"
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
                  className={inputClass}
                  placeholder="Describe your menu item..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="price"
                    className="mb-2 block text-sm font-bold"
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
                    className={inputClass}
                    placeholder="250"
                  />
                </div>

                <div>
                  <label
                    htmlFor="category"
                    className="mb-2 block text-sm font-bold"
                  >
                    Category *
                  </label>
                  <select
                    id="category"
                    name="category"
                    value={form.category}
                    onChange={update}
                    className={inputClass}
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

              {/* Image upload */}
              <div>
                <label
                  htmlFor="productImage"
                  className="mb-2 block text-sm font-bold"
                >
                  Product image *
                </label>

                <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-4">
                  <input
                    ref={fileInputRef}
                    id="productImage"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleImageChange}
                    className="block w-full text-xs text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-100 file:px-3 file:py-2 file:font-bold file:text-orange-800"
                  />

                  <p className="mt-2 text-xs leading-5 text-stone-500">
                    JPG, PNG, WebP or AVIF. Maximum file size: 5 MB.
                  </p>

                  {preview && (
                    <div className="mt-4 overflow-hidden rounded-xl border border-stone-200 bg-white p-2">
                      <img
                        src={preview}
                        alt="Product preview"
                        className="h-44 w-full rounded-lg object-contain"
                      />

                      {selectedFile && (
                        <p className="mt-2 truncate text-xs text-stone-500">
                          {selectedFile.name}
                        </p>
                      )}
                    </div>
                  )}

                  {form.image && !selectedFile && (
                    <p className="mt-3 flex items-center gap-2 text-xs font-bold text-emerald-700">
                      <CheckCircle2 size={15} />
                      Current image is saved
                    </p>
                  )}

                  {selectedFile && (
                    <button
                      type="button"
                      onClick={uploadImage}
                      disabled={uploading || busy}
                      className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm font-bold transition hover:bg-stone-100 disabled:opacity-50"
                    >
                      <ImagePlus size={17} />
                      {uploading
                        ? 'Uploading image...'
                        : form.image
                          ? 'Upload new image'
                          : 'Upload image'}
                    </button>
                  )}
                </div>
              </div>

              {/* Availability and featured options */}
              <div className="grid grid-cols-2 gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm font-semibold">
                  <input
                    type="checkbox"
                    name="isAvailable"
                    checked={form.isAvailable}
                    onChange={update}
                    className="h-4 w-4 accent-orange-600"
                  />
                  Available
                </label>

                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 p-3 text-sm font-semibold">
                  <input
                    type="checkbox"
                    name="featured"
                    checked={form.featured}
                    onChange={update}
                    className="h-4 w-4 accent-orange-600"
                  />
                  Featured
                </label>
              </div>

              <button
                type="submit"
                disabled={busy || uploading || !form.image}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-600/15 transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <RefreshCw size={17} className="animate-spin" />
                ) : isEditing ? (
                  <CheckCircle2 size={17} />
                ) : (
                  <Plus size={18} />
                )}

                {busy
                  ? isEditing
                    ? 'Updating product...'
                    : 'Saving product...'
                  : isEditing
                    ? 'Update product'
                    : 'Save menu item'}
              </button>

              {isEditing && (
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={busy || uploading}
                  className="w-full rounded-xl border border-stone-200 px-4 py-3 text-sm font-bold text-stone-600 transition hover:bg-stone-50 disabled:opacity-50"
                >
                  Cancel editing
                </button>
              )}
            </form>
          </section>

          {/* Product list */}
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Current menu</h2>
                <p className="mt-1 text-sm text-stone-500">
                  Edit details or remove an item from your menu.
                </p>
              </div>

              <span className="rounded-xl bg-white px-4 py-2.5 text-sm font-extrabold text-stone-700 ring-1 ring-stone-200">
                {products.length} items
              </span>
            </div>

            {loading && products.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
                <RefreshCw
                  size={22}
                  className="mx-auto mb-3 animate-spin text-orange-600"
                />
                Loading menu...
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
                <Package
                  size={32}
                  className="mx-auto text-stone-400"
                />
                <p className="mt-3 font-bold">No menu items yet</p>
                <p className="mt-1 text-sm text-stone-500">
                  Add your first item using the form.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                {products.map((product) => {
                  const available =
                    product.isAvailable !== undefined
                      ? product.isAvailable
                      : product.available !== false;

                  const isDemo = String(product._id).startsWith('demo-');

                  return (
                    <article
                      key={product._id}
                      className="group overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="relative h-48 bg-stone-100">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="grid h-full place-items-center text-stone-400">
                            <Package size={35} />
                          </div>
                        )}

                        <span
                          className={`absolute left-3 top-3 rounded-full px-3 py-1.5 text-[11px] font-extrabold ${
                            available
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {available ? 'Available' : 'Unavailable'}
                        </span>

                        {product.featured && (
                          <span className="absolute right-3 top-3 rounded-full bg-orange-600 px-3 py-1.5 text-[11px] font-extrabold text-white">
                            Featured
                          </span>
                        )}
                      </div>

                      <div className="p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                          {product.category || 'Other'}
                        </p>

                        <h3 className="mt-1 truncate text-lg font-black">
                          {product.name}
                        </h3>

                        <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-stone-500">
                          {product.description || 'No description added.'}
                        </p>

                        <div className="mt-4 flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
                          <p className="text-xl font-black text-orange-700">
                            ৳
                            {Number(product.price).toLocaleString('en-BD')}
                          </p>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => editProduct(product)}
                              disabled={isDemo || busy || uploading}
                              title={
                                isDemo
                                  ? 'Demo products cannot be edited'
                                  : 'Edit product'
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 px-3 py-2 text-xs font-extrabold text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteProduct(product._id)}
                              disabled={isDemo || deletingId === product._id}
                              title={
                                isDemo
                                  ? 'Demo products cannot be deleted'
                                  : 'Delete product'
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-extrabold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {deletingId === product._id ? (
                                <RefreshCw
                                  size={14}
                                  className="animate-spin"
                                />
                              ) : (
                                <Trash2 size={14} />
                              )}
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-5 text-xs text-stone-500">
          <span>Orderly Kitchen · Menu management</span>
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 font-bold text-orange-700 hover:text-orange-800"
          >
            <ArrowLeft size={14} />
            Back to dashboard
          </Link>
        </footer>
      </div>
    </main>
  );
}
