import React, { useState, useEffect } from 'react';
import {
  Boxes,
  Plus,
  AlertTriangle,
  Trash2,
  Truck,
  History,
  ShoppingCart,
  CalendarClock,
  ArrowLeftRight,
  ClipboardCheck
} from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminInventory = () => {
  const [tab, setTab] = useState('stock');
  const [items, setItems] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [movements, setMovements] = useState([]);
  const [expiringBatches, setExpiringBatches] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [reconciliations, setReconciliations] = useState([]);
  const [valuationPKR, setValuationPKR] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', category: 'Proteins', unit: 'pcs', quantity: 100, minStock: 20, purchaseCost: 100 });
  const [supForm, setSupForm] = useState({ name: '', contactPerson: '', phone: '', email: '', category: 'General' });
  const [purForm, setPurForm] = useState({ inventoryItemId: '', supplierId: '', quantity: 50, unitCostPKR: '', invoiceNumber: '' });
  const [batchForm, setBatchForm] = useState({ inventoryItemId: '', batchNumber: '', quantity: 25, expiryDate: '' });
  const [xferForm, setXferForm] = useState({ toBranch: '', inventoryItemId: '', quantity: 10, notes: '' });
  const [recForm, setRecForm] = useState({ inventoryItemId: '', countedQty: '', reason: 'Physical count' });

  const { toast } = useToast();

  const loadAll = async () => {
    setLoading(true);
    try {
      const [invRes, supRes, purRes, movRes, expRes, xferRes, brRes, recRes] = await Promise.all([
        API.get(`/inventory?lowStockOnly=${lowStockOnly}`),
        API.get('/suppliers').catch(() => ({ data: { suppliers: [] } })),
        API.get('/suppliers/purchases').catch(() => ({ data: { purchases: [] } })),
        API.get('/suppliers/movements').catch(() => ({ data: { movements: [] } })),
        API.get('/inventory/expiring?days=30').catch(() => ({ data: { expiring: [] } })),
        API.get('/inventory/transfers').catch(() => ({ data: { transfers: [] } })),
        API.get('/branches').catch(() => ({ data: { branches: [] } })),
        API.get('/inventory/reconciliations').catch(() => ({ data: { reconciliations: [] } }))
      ]);
      const invItems = invRes.data?.items || [];
      setItems(invItems);
      setValuationPKR(invRes.data?.totalValuationPKR || 0);
      setSuppliers(supRes.data?.suppliers || []);
      setPurchases(purRes.data?.purchases || []);
      setMovements(movRes.data?.movements || []);
      setExpiringBatches(expRes.data?.expiring || []);
      setTransfers(xferRes.data?.transfers || []);
      setBranches(brRes.data?.branches || []);
      setReconciliations(recRes.data?.reconciliations || []);
      if (!purForm.inventoryItemId && invItems[0]?._id) {
        setPurForm((p) => ({ ...p, inventoryItemId: invItems[0]._id }));
        setBatchForm((b) => ({ ...b, inventoryItemId: invItems[0]._id }));
        setXferForm((x) => ({ ...x, inventoryItemId: invItems[0]._id }));
        setRecForm((r) => ({ ...r, inventoryItemId: invItems[0]._id }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [lowStockOnly]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await API.post('/inventory', form);
      setShowModal(false);
      setForm({ name: '', category: 'Proteins', unit: 'pcs', quantity: 100, minStock: 20, purchaseCost: 100 });
      toast.success('Ingredient added!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not add ingredient');
    }
  };

  const handleAdjust = async (id, type) => {
    const raw = window.prompt(`Enter ${type} quantity:`);
    const amount = Number(raw);
    if (!amount || amount <= 0) return;
    const note =
      type === 'waste' || type === 'spoilage'
        ? window.prompt(`Reason for ${type}:`) || `${type} recorded`
        : `Admin ${type}`;
    try {
      await API.patch(`/inventory/${id}/adjust`, { type, amount, note });
      toast.success(`Recorded ${type} cleanly!`);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Adjustment failed');
    }
  };

  const handleCreateSupplier = async (e) => {
    e.preventDefault();
    try {
      await API.post('/suppliers', supForm);
      setSupForm({ name: '', contactPerson: '', phone: '', email: '', category: 'General' });
      toast.success('Supplier created!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create supplier');
    }
  };

  const handleRecordPurchase = async (e) => {
    e.preventDefault();
    try {
      await API.post('/suppliers/purchases', purForm);
      setPurForm((p) => ({ ...p, quantity: 50, invoiceNumber: '' }));
      toast.success('Purchase recorded & stock replenished!');
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not record purchase');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl flex items-center gap-2">
            <Boxes className="w-6 h-6 text-[#DC2626]" /> Inventory, Suppliers & Stock Valuation
          </h1>
          <p className="text-xs text-slate-500">
            Stock Valuation: <strong className="text-[#DC2626] dark:text-[#F59E0B]">{formatPKR(valuationPKR)}</strong> • Auto-deduction & cancellation restoration enabled
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setLowStockOnly((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
              lowStockOnly ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0F172A]' : 'bg-white dark:bg-[#1E293B] border-slate-200 dark:border-slate-700'
            }`}
          >
            <AlertTriangle className="w-4 h-4" /> {lowStockOnly ? 'Showing Low Stock' : 'Low Stock Filter'}
          </button>
          <button onClick={() => setShowModal(true)} className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Add Ingredient
          </button>
        </div>
      </div>

      {/* Module Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'stock', label: `Stock (${items.length})`, icon: Boxes },
          { id: 'batches', label: `Batches & Expiry (${expiringBatches.length})`, icon: CalendarClock },
          { id: 'transfers', label: `Transfers (${transfers.length})`, icon: ArrowLeftRight },
          { id: 'reconcile', label: `Reconciliation (${reconciliations.length})`, icon: ClipboardCheck },
          { id: 'suppliers', label: `Suppliers (${suppliers.length})`, icon: Truck },
          { id: 'purchases', label: `Purchases (${purchases.length})`, icon: ShoppingCart },
          { id: 'movements', label: `Movement Ledger (${movements.length})`, icon: History }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 ${
              tab === t.id
                ? 'bg-[#DC2626] text-white'
                : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : tab === 'stock' ? (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl overflow-x-auto shadow-sm">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-700 text-slate-500">
              <tr>
                <th className="p-3.5">Ingredient</th>
                <th className="p-3.5">SKU</th>
                <th className="p-3.5">In Stock</th>
                <th className="p-3.5">Unit Cost</th>
                <th className="p-3.5">Valuation</th>
                <th className="p-3.5 text-right">Adjust / Waste</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((item) => {
                const isLow = item.quantity <= item.minStock;
                return (
                  <tr key={item._id}>
                    <td className="p-3.5 font-bold">{item.name}</td>
                    <td className="p-3.5 font-mono text-slate-500">{item.sku}</td>
                    <td className="p-3.5">
                      <span className={`px-2.5 py-0.5 rounded-full font-black ${item.quantity <= 0 ? 'bg-red-100 text-[#DC2626]' : isLow ? 'bg-amber-100 text-[#D97706]' : 'bg-emerald-100 text-emerald-700'}`}>
                        {item.quantity} {item.unit}
                      </span>
                    </td>
                    <td className="p-3.5">{formatPKR(item.purchaseCost)}</td>
                    <td className="p-3.5 font-bold">{formatPKR((item.quantity || 0) * (item.purchaseCost || 0))}</td>
                    <td className="p-3.5 text-right space-x-1.5">
                      <button onClick={() => handleAdjust(item._id, 'restock')} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold">+ Restock</button>
                      <button onClick={() => handleAdjust(item._id, 'waste')} className="px-2.5 py-1 rounded-lg bg-amber-100 text-[#D97706] font-bold">Waste</button>
                      <button onClick={() => handleAdjust(item._id, 'spoilage')} className="px-2.5 py-1 rounded-lg bg-red-100 text-[#DC2626] font-bold">Spoilage</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : tab === 'suppliers' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateSupplier} className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit text-xs">
            <h2 className="font-bold text-base">Add Supplier</h2>
            <input type="text" required placeholder="Supplier Name *" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
            <input type="text" required placeholder="Phone *" value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
            <input type="email" placeholder="Email" value={supForm.email} onChange={(e) => setSupForm({ ...supForm, email: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5" />
            <select value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              {['Proteins', 'Bakery', 'Dairy', 'Produce', 'Sauces & Spices', 'Beverages', 'Packaging', 'General'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold">Save Supplier</button>
          </form>

          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3">
            <h2 className="font-bold text-base">Active Suppliers</h2>
            {suppliers.length === 0 ? (
              <p className="text-xs text-slate-500">No suppliers added yet.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {suppliers.map((s) => (
                  <div key={s._id} className="py-3 flex justify-between items-center">
                    <div>
                      <p className="font-bold text-sm">{s.name}</p>
                      <p className="text-slate-500">{s.phone} • {s.category}</p>
                    </div>
                    <button
                      onClick={async () => {
                        await API.delete(`/suppliers/${s._id}`);
                        loadAll();
                      }}
                      className="text-slate-400 hover:text-[#DC2626]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'purchases' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleRecordPurchase} className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit text-xs">
            <h2 className="font-bold text-base">Record Stock Purchase</h2>
            <select value={purForm.inventoryItemId} onChange={(e) => setPurForm({ ...purForm, inventoryItemId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              {items.map((i) => <option key={i._id} value={i._id}>{i.name} ({i.unit})</option>)}
            </select>
            <select value={purForm.supplierId} onChange={(e) => setPurForm({ ...purForm, supplierId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5">
              <option value="">Direct Market / Cash Purchase</option>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            <input type="number" required placeholder="Quantity" value={purForm.quantity} onChange={(e) => setPurForm({ ...purForm, quantity: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            <input type="number" placeholder="Unit Cost PKR (optional override)" value={purForm.unitCostPKR} onChange={(e) => setPurForm({ ...purForm, unitCostPKR: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            <input type="text" placeholder="Invoice #" value={purForm.invoiceNumber} onChange={(e) => setPurForm({ ...purForm, invoiceNumber: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5" />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold">Record Purchase</button>
          </form>
          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs">
            <h2 className="font-bold text-base mb-3">Purchase History</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {purchases.map((p) => (
                <div key={p._id} className="py-2.5 flex justify-between">
                  <div>
                    <p className="font-bold">{p.inventoryItem?.name} (+{p.quantity} {p.inventoryItem?.unit})</p>
                    <p className="text-slate-500">{p.supplier?.name || 'Direct'} • {p.invoiceNumber || 'No Invoice'}</p>
                  </div>
                  <span className="font-black text-[#DC2626]">{formatPKR((p.totalCostPaisa || 0) / 100)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : tab === 'batches' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await API.post(`/inventory/${batchForm.inventoryItemId}/batches`, batchForm);
                setBatchForm((b) => ({ ...b, batchNumber: '', expiryDate: '' }));
                toast.success('Batch & expiry recorded!');
                loadAll();
              } catch (err) {
                toast.error(err.response?.data?.message || 'Batch creation failed');
              }
            }}
            className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit text-xs"
          >
            <h2 className="font-bold text-base">Receive Batch with Expiry</h2>
            <select value={batchForm.inventoryItemId} onChange={(e) => setBatchForm({ ...batchForm, inventoryItemId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              {items.map((i) => <option key={i._id} value={i._id}>{i.name}</option>)}
            </select>
            <input type="text" required placeholder="Batch # (e.g. B-2026-01)" value={batchForm.batchNumber} onChange={(e) => setBatchForm({ ...batchForm, batchNumber: e.target.value.toUpperCase() })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <input type="number" required min={1} placeholder="Quantity" value={batchForm.quantity} onChange={(e) => setBatchForm({ ...batchForm, quantity: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <input type="date" required value={batchForm.expiryDate} onChange={(e) => setBatchForm({ ...batchForm, expiryDate: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold">Add Batch</button>
          </form>
          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs space-y-3">
            <h2 className="font-bold text-base">Expiring Within 30 Days ({expiringBatches.length})</h2>
            {expiringBatches.map((b, idx) => (
              <div key={idx} className="flex justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <span><strong>{b.itemName}</strong> • Batch {b.batchNumber} ({b.quantity} {b.unit})</span>
                <span className={`font-black ${b.isExpired ? 'text-[#DC2626]' : 'text-[#F59E0B]'}`}>
                  Exp: {new Date(b.expiryDate).toLocaleDateString()} {b.isExpired ? '(EXPIRED)' : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'transfers' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await API.post('/inventory/transfers', xferForm);
                toast.success('Inter-branch stock transfer queued!');
                loadAll();
              } catch (err) {
                toast.error(err.response?.data?.message || 'Transfer failed');
              }
            }}
            className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit text-xs"
          >
            <h2 className="font-bold text-base">Transfer Central → Branch</h2>
            <select required value={xferForm.toBranch} onChange={(e) => setXferForm({ ...xferForm, toBranch: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              <option value="">Select Target Branch...</option>
              {branches.map((br) => <option key={br._id} value={br._id}>{br.name} ({br.code})</option>)}
            </select>
            <select value={xferForm.inventoryItemId} onChange={(e) => setXferForm({ ...xferForm, inventoryItemId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              {items.map((i) => <option key={i._id} value={i._id}>{i.name} ({i.quantity} {i.unit})</option>)}
            </select>
            <input type="number" required min={1} value={xferForm.quantity} onChange={(e) => setXferForm({ ...xferForm, quantity: Number(e.target.value) })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold">Initiate Transfer</button>
          </form>
          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs space-y-3">
            <h2 className="font-bold text-base">Stock Transfers ({transfers.length})</h2>
            {transfers.map((tr) => (
              <div key={tr._id} className="flex justify-between items-center p-3 rounded-xl bg-slate-50 dark:bg-slate-900">
                <span><strong>{tr.inventoryItem?.name}</strong> ({tr.quantity}) → {tr.toBranch?.name}</span>
                {tr.status !== 'completed' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await API.patch(`/inventory/transfers/${tr._id}/complete`);
                      toast.success('Transfer completed!');
                      loadAll();
                    }}
                    className="bg-emerald-600 text-white px-3 py-1 rounded-lg font-bold"
                  >
                    Complete Transfer
                  </button>
                ) : (
                  <span className="font-black text-emerald-600 uppercase">Completed</span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : tab === 'reconcile' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await API.post('/inventory/reconcile', recForm);
                toast.success('Stock reconciliation saved!');
                loadAll();
              } catch (err) {
                toast.error(err.response?.data?.message || 'Reconciliation failed');
              }
            }}
            className="lg:col-span-4 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 h-fit text-xs"
          >
            <h2 className="font-bold text-base">Physical Stock Audit</h2>
            <select value={recForm.inventoryItemId} onChange={(e) => setRecForm({ ...recForm, inventoryItemId: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 font-bold">
              {items.map((i) => <option key={i._id} value={i._id}>{i.name} (System: {i.quantity})</option>)}
            </select>
            <input type="number" required min={0} placeholder="Counted Physical Qty" value={recForm.countedQty} onChange={(e) => setRecForm({ ...recForm, countedQty: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <input type="text" required placeholder="Audit Reason" value={recForm.reason} onChange={(e) => setRecForm({ ...recForm, reason: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2" />
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-bold">Reconcile Stock</button>
          </form>
          <div className="lg:col-span-8 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs space-y-2">
            <h2 className="font-bold text-base">Reconciliation History</h2>
            {reconciliations.map((r) => (
              <div key={r._id} className="flex justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                <span><strong>{r.inventoryItem?.name}</strong>: Sys {r.systemQty} → Counted {r.countedQty}</span>
                <span className={`font-black ${r.varianceQty < 0 ? 'text-[#DC2626]' : 'text-emerald-600'}`}>
                  Var: {r.varianceQty >= 0 ? `+${r.varianceQty}` : r.varianceQty}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-xs">
          <h2 className="font-bold text-base mb-3">Immutable Inventory Movement Ledger</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {movements.map((m) => (
              <div key={m._id} className="py-2.5 flex justify-between">
                <div>
                  <span className="uppercase font-black text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 mr-2">{m.type}</span>
                  <span className="font-bold">{m.inventoryItem?.name}</span>
                  <span className="text-slate-500 ml-2">{m.reason}</span>
                </div>
                <span className={`font-black ${m.change >= 0 ? 'text-emerald-600' : 'text-[#DC2626]'}`}>
                  {m.change >= 0 ? `+${m.change}` : m.change} (→ {m.newQty})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h2 className="font-heading font-black text-lg">Add Inventory Ingredient</h2>
            <input type="text" required placeholder="Ingredient Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs font-bold">
                {['Proteins', 'Bakery', 'Dairy', 'Produce', 'Sauces & Spices', 'Beverages', 'Packaging'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2.5 text-xs font-bold">
                {['pcs', 'packs', 'kg', 'g', 'ltr', 'ml'].map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input type="number" required placeholder="Qty" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
              <input type="number" required placeholder="Min Stock" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
              <input type="number" required placeholder="Cost PKR" value={form.purchaseCost} onChange={(e) => setForm({ ...form, purchaseCost: Number(e.target.value) })} className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="bg-[#DC2626] text-white px-5 py-2 rounded-xl text-xs font-bold">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminInventory;
