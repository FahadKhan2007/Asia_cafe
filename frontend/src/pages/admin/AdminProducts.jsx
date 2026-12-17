import React, { useState, useEffect } from 'react';
import { UtensilsCrossed, Plus, Edit2, Trash2, Search, Upload, X } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminProducts = () => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    description: '',
    price: 900,
    discountPrice: 0,
    category: '',
    sku: '',
    stockQuantity: 100,
    image: '',
    ingredientsText: '',
    preparationTime: '15 mins',
    calories: 550,
    spiceLevel: 'Mild',
    isVeg: false,
    isAvailable: true,
    isFeatured: false,
    isBestSeller: false,
    sizesText: 'Regular:0, Large:250',
    addOnsText: 'Extra Cheese:120, Special Sauce:80'
  });

  const { toast } = useToast();

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, cRes] = await Promise.all([
        API.get('/products?limit=250'),
        API.get('/categories?all=true')
      ]);
      setProducts(pRes.data?.products || []);
      setCategories(cRes.data?.categories || []);
    } catch {
      toast.error('Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openModal = (prod = null) => {
    setEditing(prod);
    if (prod) {
      setForm({
        name: prod.name || '',
        description: prod.description || '',
        price: prod.price || 0,
        discountPrice: prod.discountPrice || 0,
        category: prod.category?._id || prod.category || '',
        sku: prod.sku || '',
        stockQuantity: prod.stockQuantity ?? 100,
        image: prod.image || '',
        ingredientsText: (prod.ingredients || []).join(', '),
        preparationTime: prod.preparationTime || '15 mins',
        calories: prod.calories || 500,
        spiceLevel: prod.spiceLevel || 'Mild',
        isVeg: Boolean(prod.isVeg),
        isAvailable: prod.isAvailable !== false,
        isFeatured: Boolean(prod.isFeatured),
        isBestSeller: Boolean(prod.isBestSeller),
        sizesText: (prod.customizationOptions?.sizes || [])
          .map((s) => `${s.name}:${s.extraPrice}`)
          .join(', '),
        addOnsText: (prod.customizationOptions?.addOns || [])
          .map((a) => `${a.name}:${a.price}`)
          .join(', ')
      });
    } else {
      setForm({
        name: '',
        description: '',
        price: 850,
        discountPrice: 0,
        category: categories[0]?._id || '',
        sku: '',
        stockQuantity: 100,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700&auto=format&fit=crop&q=80',
        ingredientsText: 'Fresh ingredients, Chef sauce',
        preparationTime: '15 mins',
        calories: 550,
        spiceLevel: 'Mild',
        isVeg: false,
        isAvailable: true,
        isFeatured: false,
        isBestSeller: false,
        sizesText: 'Regular:0, Large:250',
        addOnsText: 'Extra Cheese:120'
      });
    }
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    setUploading(true);
    try {
      const { data } = await API.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setForm((f) => ({ ...f, image: data.imageUrl }));
      toast.success(`Image uploaded (${data.storage || 'saved'})!`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Image upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const parsePairs = (str, keyName) =>
      str
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((pair) => {
          const [n, val] = pair.split(':');
          return { name: (n || 'Regular').trim(), [keyName]: Number(val) || 0 };
        });

    const payload = {
      name: form.name,
      description: form.description,
      price: Number(form.price),
      discountPrice: Number(form.discountPrice) || 0,
      category: form.category,
      sku: form.sku || undefined,
      stockQuantity: Number(form.stockQuantity),
      image: form.image,
      ingredients: form.ingredientsText.split(',').map((i) => i.trim()).filter(Boolean),
      preparationTime: form.preparationTime,
      calories: Number(form.calories),
      spiceLevel: form.spiceLevel,
      isVeg: form.isVeg,
      isAvailable: form.isAvailable,
      isFeatured: form.isFeatured,
      isBestSeller: form.isBestSeller,
      customizationOptions: {
        sizes: parsePairs(form.sizesText, 'extraPrice'),
        addOns: parsePairs(form.addOnsText, 'price'),
        removableIngredients: editing?.customizationOptions?.removableIngredients || [],
        drinkOptions: editing?.customizationOptions?.drinkOptions || []
      }
    };

    try {
      if (editing) {
        await API.put(`/products/${editing._id}`, payload);
        toast.success('Product updated!');
      } else {
        await API.post('/products', payload);
        toast.success('Product created!');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save product');
    }
  };

  const handleQuickToggle = async (prod, field) => {
    try {
      await API.put(`/products/${prod._id}`, { [field]: !prod[field] });
      toast.success('Updated product status');
      loadData();
    } catch {
      toast.error('Toggle failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product permanently?')) return;
    try {
      await API.delete(`/products/${id}`);
      toast.info('Product deleted');
      loadData();
    } catch {
      toast.error('Delete failed');
    }
  };

  const filtered = products.filter((p) => {
    const matchCat = selectedCat === 'all' || (p.category?._id || p.category) === selectedCat;
    const q = keyword.trim().toLowerCase();
    const matchKw = !q || p.name?.toLowerCase().includes(q) || p.sku?.toLowerCase().includes(q);
    return matchCat && matchKw;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <UtensilsCrossed className="w-6 h-6 text-[#DC2626]" /> Food Products ({filtered.length})
          </h1>
          <p className="text-xs text-slate-500">Manage all 160 menu items, PKR pricing, stock, sizes & add-ons</p>
        </div>
        <button
          onClick={() => openModal(null)}
          className="bg-[#DC2626] text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Create Product
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by dish name or SKU..."
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
        <select
          value={selectedCat}
          onChange={(e) => setSelectedCat(e.target.value)}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs font-bold"
        >
          <option value="all">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c._id} value={c._id}>{c.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="h-60 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">SKU / Category</th>
                <th className="p-3.5">PKR Price</th>
                <th className="p-3.5">Stock</th>
                <th className="p-3.5">Flags</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((p) => (
                <tr key={p._id}>
                  <td className="p-3.5 flex items-center gap-3">
                    <img
                      src={p.image}
                      alt={p.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = '/images/menu/classic-smoky-bbq-beef-burger.jpg';
                      }}
                      className="w-11 h-11 rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                    />
                    <span className="font-bold max-w-[200px] truncate">{p.name}</span>
                  </td>
                  <td className="p-3.5">
                    <span className="font-mono text-slate-500 block">{p.sku}</span>
                    <span className="font-semibold">{p.category?.name}</span>
                  </td>
                  <td className="p-3.5">
                    <span className="font-black text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(p.discountPrice > 0 ? p.discountPrice : p.price)}</span>
                    {p.discountPrice > 0 && <span className="block text-[10px] line-through text-slate-400">{formatPKR(p.price)}</span>}
                  </td>
                  <td className="p-3.5 font-bold">{p.stockQuantity ?? 100}</td>
                  <td className="p-3.5 space-x-1">
                    <button
                      onClick={() => handleQuickToggle(p, 'isAvailable')}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.isAvailable ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#DC2626]'}`}
                    >
                      {p.isAvailable ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      onClick={() => handleQuickToggle(p, 'isFeatured')}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.isFeatured ? 'bg-amber-100 text-[#D97706]' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                    >
                      Featured
                    </button>
                    <button
                      onClick={() => handleQuickToggle(p, 'isBestSeller')}
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.isBestSeller ? 'bg-[#DC2626] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}
                    >
                      Best
                    </button>
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    <button onClick={() => openModal(p)} className="p-1.5 text-slate-500 hover:text-[#F59E0B]">
                      <Edit2 className="w-4 h-4 inline" />
                    </button>
                    <button onClick={() => handleDelete(p._id)} className="p-1.5 text-slate-400 hover:text-[#DC2626]">
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 overflow-y-auto flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-2xl w-full space-y-4 my-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-black text-xl">{editing ? 'Edit Product' : 'Create Product'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <input
                type="text"
                required
                placeholder="Product Name *"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
              <select
                required
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 font-bold"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
              <input
                type="number"
                required
                placeholder="Price (PKR) *"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
              <input
                type="number"
                placeholder="Sale Price (PKR, 0 if none)"
                value={form.discountPrice}
                onChange={(e) => setForm({ ...form, discountPrice: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
              <input
                type="number"
                placeholder="Stock Quantity"
                value={form.stockQuantity}
                onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
              <input
                type="text"
                placeholder="SKU (optional auto-generated)"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5"
              />
            </div>

            <textarea
              rows={2}
              required
              placeholder="Product Description *"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs"
            />

            <div className="flex gap-2 items-center">
              <input
                type="text"
                required
                placeholder="Image URL"
                value={form.image}
                onChange={(e) => setForm({ ...form, image: e.target.value })}
                className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs"
              />
              <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" /> {uploading ? 'Uploading...' : 'Upload'}
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-500 block mb-1">Sizes (Name:ExtraPKR, comma-sep)</label>
                <input
                  type="text"
                  value={form.sizesText}
                  onChange={(e) => setForm({ ...form, sizesText: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
                />
              </div>
              <div>
                <label className="font-bold text-slate-500 block mb-1">Add-ons (Name:PKR, comma-sep)</label>
                <input
                  type="text"
                  value={form.addOnsText}
                  onChange={(e) => setForm({ ...form, addOnsText: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-bold">
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isAvailable} onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })} /> Available
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} /> Featured
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isBestSeller} onChange={(e) => setForm({ ...form, isBestSeller: e.target.checked })} /> Best Seller
              </label>
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={form.isVeg} onChange={(e) => setForm({ ...form, isVeg: e.target.checked })} /> Vegetarian
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" className="bg-[#DC2626] text-white px-6 py-2.5 rounded-xl text-xs font-black">
                {editing ? 'Update Product' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminProducts;
