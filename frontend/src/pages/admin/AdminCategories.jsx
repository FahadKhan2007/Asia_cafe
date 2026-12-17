import React, { useState, useEffect } from 'react';
import { Layers, Plus, Edit2, Trash2, Upload, X } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', image: '', displayOrder: 1, isActive: true });
  const { toast } = useToast();

  const loadCategories = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/categories?all=true');
      setCategories(data.categories || []);
    } catch {
      toast.error('Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openModal = (cat = null) => {
    setEditing(cat);
    setForm(
      cat
        ? {
            name: cat.name,
            description: cat.description || '',
            image: cat.image || '',
            displayOrder: cat.displayOrder || 1,
            isActive: cat.isActive !== false
          }
        : {
            name: '',
            description: '',
            image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=80',
            displayOrder: categories.length + 1,
            isActive: true
          }
    );
    setModalOpen(true);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('image', file);
    try {
      const { data } = await API.post('/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setForm((f) => ({ ...f, image: data.imageUrl }));
      toast.success('Category image uploaded!');
    } catch {
      toast.error('Upload failed');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await API.put(`/categories/${editing._id}`, form);
        toast.success('Category updated!');
      } else {
        await API.post('/categories', form);
        toast.success('Category created!');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed');
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    try {
      await API.delete(`/categories/${cat._id}`);
      toast.info('Category deleted');
      loadCategories();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete non-empty category');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#DC2626]" /> Categories ({categories.length})
          </h1>
          <p className="text-xs text-slate-500">Order, images & active status across all 16 kitchens</p>
        </div>
        <button onClick={() => openModal(null)} className="bg-[#DC2626] text-white px-4 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
          <Plus className="w-4 h-4" /> Add Category
        </button>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((c) => (
            <div key={c._id} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-sm">
              <img src={c.image} alt={c.name} className="w-full h-36 object-cover" />
              <div className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">{c.name}</h3>
                  <span className="text-[10px] font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">#{c.displayOrder}</span>
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2">{c.description}</p>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${c.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#DC2626]'}`}>
                    {c.isActive ? 'Active' : 'Inactive'}
                  </span>
                  <div className="space-x-2">
                    <button onClick={() => openModal(c)} className="text-slate-500 hover:text-[#F59E0B]"><Edit2 className="w-4 h-4 inline" /></button>
                    <button onClick={() => handleDelete(c)} className="text-slate-400 hover:text-[#DC2626]"><Trash2 className="w-4 h-4 inline" /></button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-md w-full space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="font-heading font-black text-lg">{editing ? 'Edit Category' : 'New Category'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="w-5 h-5" /></button>
            </div>
            <input type="text" required placeholder="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm" />
            <textarea rows={2} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-xs" />
            <div className="flex gap-2">
              <input type="text" placeholder="Image URL" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} className="flex-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
              <label className="cursor-pointer bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1">
                <Upload className="w-3.5 h-3.5" /> Upload
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>
            <div className="flex items-center justify-between text-xs font-bold">
              <input type="number" min={1} value={form.displayOrder} onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })} className="w-24 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
            </div>
            <button type="submit" className="w-full bg-[#DC2626] text-white py-3 rounded-xl font-bold text-xs">Save Category</button>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminCategories;
