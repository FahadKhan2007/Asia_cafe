import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutGrid,
  QrCode,
  GitBranch,
  Trash2,
  ClipboardCheck,
  Wrench,
  FileText,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  Printer,
  Download
} from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const AdminOperations = () => {
  const { toast } = useToast();
  const [tab, setTab] = useState('floor');
  const [loading, setLoading] = useState(true);

  const [tables, setTables] = useState([]);
  const [waiters, setWaiters] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [qrAsset, setQrAsset] = useState(null);

  const [recipes, setRecipes] = useState([]);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [versions, setVersions] = useState([]);
  const [subForm, setSubForm] = useState({ originalIngredient: '', substituteIngredient: '', extraPricePKR: 0 });
  const [changeSummary, setChangeSummary] = useState('');

  const [wasteLogs, setWasteLogs] = useState([]);
  const [wasteTotalPKR, setWasteTotalPKR] = useState(0);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [wasteForm, setWasteForm] = useState({
    inventoryItemId: '',
    itemName: '',
    quantity: 1,
    reason: 'Prep Trim',
    station: 'Prep Line',
    estimatedCostPKR: 0,
    notes: ''
  });

  const [checklists, setChecklists] = useState([]);
  const [checklistType, setChecklistType] = useState('Opening');

  const [equipment, setEquipment] = useState([]);
  const [eqForm, setEqForm] = useState({
    equipmentName: '',
    station: 'Main Kitchen',
    maintenanceType: 'Preventive',
    intervalDays: 30,
    nextDueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    estimatedCostPKR: 2500
  });

  const [handovers, setHandovers] = useState([]);
  const [handoverNotes, setHandoverNotes] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [fpRes, recRes, wasteRes, invRes, chkRes, eqRes, hoRes] = await Promise.all([
        API.get('/ops/tables/floor-plan'),
        API.get('/ops/recipes'),
        API.get('/ops/waste'),
        API.get('/inventory'),
        API.get('/ops/checklists'),
        API.get('/ops/equipment'),
        API.get('/ops/handover')
      ]);
      setTables(fpRes.data?.tables || []);
      setWaiters(fpRes.data?.waiters || []);
      if (fpRes.data?.tables?.length && !selectedTable) setSelectedTable(fpRes.data.tables[0]);
      setRecipes(recRes.data?.products || []);
      setWasteLogs(wasteRes.data?.logs || []);
      setWasteTotalPKR(wasteRes.data?.totalCostPKR || 0);
      setInventoryItems(invRes.data?.items || invRes.data?.inventory || []);
      setChecklists(chkRes.data?.checklists || []);
      setEquipment(eqRes.data?.equipment || []);
      setHandovers(hoRes.data?.handovers || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load restaurant operations');
    } finally {
      setLoading(false);
    }
  }, [selectedTable, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadTableQr = useCallback(async (tableId) => {
    if (!tableId) return;
    try {
      const { data } = await API.get(`/ops/tables/${tableId}/qr`);
      setQrAsset(data);
    } catch {
      setQrAsset(null);
    }
  }, []);

  useEffect(() => {
    if (selectedTable?._id) loadTableQr(selectedTable._id);
  }, [selectedTable?._id, selectedTable?.qrToken, loadTableQr]);

  const handleSaveFloorTable = async (e) => {
    e.preventDefault();
    if (!selectedTable) return;
    try {
      const { data } = await API.patch(`/ops/tables/${selectedTable._id}/floor-plan`, {
        floorPlan: selectedTable.floorPlan,
        section: selectedTable.section,
        capacity: selectedTable.capacity,
        label: selectedTable.label,
        assignedWaiter: selectedTable.assignedWaiter?._id || selectedTable.assignedWaiter || null,
        qrEnabled: selectedTable.qrEnabled
      });
      setSelectedTable(data.table);
      toast.success(`Floor plan saved for ${data.table.tableNumber}`);
      loadAll();
    } catch {
      toast.error('Failed to update floor layout');
    }
  };

  const handleRotateQr = async (tableId) => {
    try {
      const { data } = await API.patch(`/ops/tables/${tableId}/floor-plan`, { regenerateQr: true });
      setSelectedTable(data.table);
      toast.success('New QR token generated');
      await loadTableQr(tableId);
      loadAll();
    } catch {
      toast.error('QR rotation failed');
    }
  };

  const handleToggleQrEnabled = async (table) => {
    try {
      const nextEnabled = !(table.qrEnabled !== false);
      const { data } = await API.patch(`/ops/tables/${table._id}/floor-plan`, { qrEnabled: nextEnabled });
      setSelectedTable(data.table);
      toast.success(nextEnabled ? `QR enabled for ${table.tableNumber}` : `QR deactivated for ${table.tableNumber}`);
      loadAll();
    } catch {
      toast.error('Failed to update QR active status');
    }
  };

  const downloadQrSvg = () => {
    if (!qrAsset?.svg || !selectedTable) return;
    const blob = new Blob([qrAsset.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `asia-cafe-${selectedTable.tableNumber}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadRecipeVersions = async (prod) => {
    setSelectedRecipe(prod);
    try {
      const { data } = await API.get(`/ops/recipes/${prod._id}/versions`);
      setVersions(data.versions || []);
    } catch {
      toast.error('Failed to fetch recipe version history');
    }
  };

  const handleAddSubstitution = async (e) => {
    e.preventDefault();
    if (!selectedRecipe) return;
    try {
      const updatedSubs = [
        ...(selectedRecipe.substitutions || []),
        {
          originalIngredient: subForm.originalIngredient,
          substituteIngredient: subForm.substituteIngredient,
          extraPricePKR: Number(subForm.extraPricePKR) || 0,
          isAvailable: true
        }
      ];
      const { data } = await API.put(`/ops/recipes/${selectedRecipe._id}`, {
        substitutions: updatedSubs,
        changeSummary: changeSummary || `Added substitute ${subForm.substituteIngredient}`
      });
      toast.success(`Saved recipe v${data.product.recipeVersion}`);
      setSubForm({ originalIngredient: '', substituteIngredient: '', extraPricePKR: 0 });
      setChangeSummary('');
      loadRecipeVersions(data.product);
      loadAll();
    } catch {
      toast.error('Failed to update recipe');
    }
  };

  const handleRollback = async (productId, versionNumber) => {
    try {
      const { data } = await API.post(`/ops/recipes/${productId}/rollback/${versionNumber}`);
      toast.success(`Rolled back to v${versionNumber} (now v${data.product.recipeVersion})`);
      loadRecipeVersions(data.product);
      loadAll();
    } catch {
      toast.error('Rollback failed');
    }
  };

  const handleCreateWaste = async (e) => {
    e.preventDefault();
    try {
      await API.post('/ops/waste', wasteForm);
      toast.success('Prep waste logged & inventory adjusted');
      setWasteForm({
        inventoryItemId: '',
        itemName: '',
        quantity: 1,
        reason: 'Prep Trim',
        station: 'Prep Line',
        estimatedCostPKR: 0,
        notes: ''
      });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log waste');
    }
  };

  const handleCreateChecklist = async () => {
    try {
      await API.post('/ops/checklists', { checklistType });
      toast.success(`${checklistType} checklist created`);
      loadAll();
    } catch {
      toast.error('Failed to create checklist');
    }
  };

  const handleToggleChecklistItem = async (checklistId, itemId) => {
    try {
      await API.patch(`/ops/checklists/${checklistId}/toggle`, { itemId });
      loadAll();
    } catch {
      toast.error('Failed to update checklist item');
    }
  };

  const handleCreateEquipment = async (e) => {
    e.preventDefault();
    try {
      await API.post('/ops/equipment', eqForm);
      toast.success('Maintenance schedule added');
      setEqForm({
        equipmentName: '',
        station: 'Main Kitchen',
        maintenanceType: 'Preventive',
        intervalDays: 30,
        nextDueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
        estimatedCostPKR: 2500
      });
      loadAll();
    } catch {
      toast.error('Failed to add equipment');
    }
  };

  const handleCompleteService = async (id) => {
    try {
      await API.patch(`/ops/equipment/${id}/complete`, { technicianName: 'In-House Maintenance' });
      toast.success('Service recorded & next interval scheduled');
      loadAll();
    } catch {
      toast.error('Failed to complete maintenance');
    }
  };

  const handleGenerateHandover = async () => {
    try {
      await API.post('/ops/handover/generate', {
        shiftLabel: new Date().getHours() < 16 ? 'Morning / Lunch Shift' : 'Evening / Dinner Shift',
        handoverNotes
      });
      setHandoverNotes('');
      toast.success('Automated Shift Handover Report generated!');
      loadAll();
    } catch {
      toast.error('Failed to generate shift handover');
    }
  };

  const tabs = [
    { id: 'floor', label: 'Floor Plan & QR Tables', icon: LayoutGrid },
    { id: 'recipes', label: 'Recipes & Substitutions', icon: GitBranch },
    { id: 'waste', label: 'Prep Waste Log', icon: Trash2 },
    { id: 'checklists', label: 'Checklists & Equipment', icon: ClipboardCheck },
    { id: 'handover', label: 'Shift Handover', icon: FileText }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading font-black text-2xl sm:text-3xl">Restaurant Operations & QR Hub</h1>
          <p className="text-xs text-slate-500">Visual dining floor layout, table QR ordering, recipe versioning, prep waste & shift handovers</p>
        </div>
        <button
          onClick={loadAll}
          className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 rounded-xl text-xs font-black inline-flex items-center gap-2 transition-all ${
              tab === t.id
                ? 'bg-[#DC2626] text-white shadow-sm'
                : 'bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <t.icon className="w-4 h-4" /> {t.label}
          </button>
        ))}
      </div>

      {/* 1. VISUAL FLOOR PLAN & QR */}
      {tab === 'floor' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base">Interactive Dining Floor Plan</h2>
              <span className="text-[11px] text-slate-500">Click any table to edit coordinates, waiter or QR URL</span>
            </div>
            <div className="relative h-[420px] rounded-2xl bg-slate-100 dark:bg-slate-900 border-2 border-dashed border-slate-300 dark:border-slate-700 overflow-hidden">
              {tables.map((t) => {
                const fp = t.floorPlan || { x: 10, y: 10, width: 14, height: 16, shape: 'square' };
                const statusCls =
                  t.status === 'occupied'
                    ? 'bg-[#DC2626] text-white'
                    : t.status === 'cleaning'
                    ? 'bg-amber-400 text-[#0F172A]'
                    : 'bg-emerald-600 text-white';
                return (
                  <button
                    key={t._id}
                    type="button"
                    onClick={() => setSelectedTable(t)}
                    style={{
                      left: `${fp.x}%`,
                      top: `${fp.y}%`,
                      width: `${fp.width}%`,
                      height: `${fp.height}%`
                    }}
                    className={`absolute flex flex-col items-center justify-center p-1 text-center shadow-md transition-all ${
                      fp.shape === 'round' ? 'rounded-full' : 'rounded-2xl'
                    } ${statusCls} ${
                      selectedTable?._id === t._id ? 'ring-4 ring-[#F59E0B] scale-105 z-10' : ''
                    }`}
                  >
                    <span className="font-black text-xs">{t.tableNumber}</span>
                    <span className="text-[9px] opacity-90">{t.capacity}P • {t.status}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <QrCode className="w-4 h-4 text-[#DC2626]" />
              {selectedTable ? `Edit ${selectedTable.tableNumber}` : 'Select a Table'}
            </h2>
            {selectedTable && (
              <form onSubmit={handleSaveFloorTable} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold block mb-1">X Pos (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={selectedTable.floorPlan?.x ?? 10}
                      onChange={(e) =>
                        setSelectedTable((prev) => ({
                          ...prev,
                          floorPlan: { ...prev.floorPlan, x: Number(e.target.value) }
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Y Pos (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={90}
                      value={selectedTable.floorPlan?.y ?? 10}
                      onChange={(e) =>
                        setSelectedTable((prev) => ({
                          ...prev,
                          floorPlan: { ...prev.floorPlan, y: Number(e.target.value) }
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-bold block mb-1">Shape</label>
                    <select
                      value={selectedTable.floorPlan?.shape || 'square'}
                      onChange={(e) =>
                        setSelectedTable((prev) => ({
                          ...prev,
                          floorPlan: { ...prev.floorPlan, shape: e.target.value }
                        }))
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    >
                      <option value="square">Square</option>
                      <option value="rect">Rectangle</option>
                      <option value="round">Round</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Seats</label>
                    <input
                      type="number"
                      min={1}
                      value={selectedTable.capacity || 4}
                      onChange={(e) => setSelectedTable((p) => ({ ...p, capacity: Number(e.target.value) }))}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold block mb-1">Assigned Waiter</label>
                  <select
                    value={selectedTable.assignedWaiter?._id || selectedTable.assignedWaiter || ''}
                    onChange={(e) => setSelectedTable((p) => ({ ...p, assignedWaiter: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  >
                    <option value="">Unassigned</option>
                    {waiters.map((w) => (
                      <option key={w._id} value={w._id}>{w.name} ({w.role})</option>
                    ))}
                  </select>
                </div>

                {selectedTable.qrToken && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="font-black text-[11px] uppercase text-[#DC2626]">Table QR Code ({selectedTable.tableNumber})</p>
                      <button
                        type="button"
                        onClick={() => handleToggleQrEnabled(selectedTable)}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          selectedTable.qrEnabled !== false ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-[#DC2626]'
                        }`}
                      >
                        {selectedTable.qrEnabled !== false ? 'Active (Disable)' : 'Disabled (Activate)'}
                      </button>
                    </div>
                    {qrAsset?.svg && (
                      <div
                        className="bg-white p-3 rounded-xl flex justify-center border border-slate-200"
                        dangerouslySetInnerHTML={{ __html: qrAsset.svg }}
                      />
                    )}
                    <code className="block break-all text-[11px] bg-white dark:bg-slate-800 p-2 rounded-lg">
                      {qrAsset?.qrUrl || `${window.location.origin}/qr/${selectedTable.qrToken}`}
                    </code>
                    <div className="grid grid-cols-2 gap-2">
                      <a
                        href={`/qr/${selectedTable.qrToken}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-[#0F172A] text-white py-2 rounded-xl font-bold text-center inline-flex items-center justify-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Open Menu
                      </a>
                      <button
                        type="button"
                        onClick={() => handleRotateQr(selectedTable._id)}
                        className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 font-bold inline-flex items-center justify-center gap-1"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Regenerate
                      </button>
                      {qrAsset?.pngDataUrl && (
                        <a
                          href={qrAsset.pngDataUrl}
                          download={`asia-cafe-${selectedTable.tableNumber}-qr.png`}
                          className="bg-[#F59E0B] text-[#0F172A] py-2 rounded-xl font-black text-center inline-flex items-center justify-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> PNG
                        </a>
                      )}
                      {qrAsset?.svg && (
                        <button
                          type="button"
                          onClick={downloadQrSvg}
                          className="bg-slate-200 dark:bg-slate-800 py-2 rounded-xl font-bold inline-flex items-center justify-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> SVG
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-black">
                  Save Table Layout
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* 2. RECIPES & SUBSTITUTIONS */}
      {tab === 'recipes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-3">
            <h2 className="font-bold text-base">Menu Dishes & Active Recipe Revisions</h2>
            <div className="max-h-[450px] overflow-y-auto space-y-2">
              {recipes.slice(0, 60).map((p) => (
                <button
                  key={p._id}
                  type="button"
                  onClick={() => loadRecipeVersions(p)}
                  className={`w-full text-left p-3 rounded-xl border text-xs flex justify-between items-center ${
                    selectedRecipe?._id === p._id
                      ? 'border-[#DC2626] bg-red-50/40 dark:bg-red-950/20'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div>
                    <p className="font-bold">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Substitutions: {p.substitutions?.length || 0} • BOM Items: {p.inventoryRecipe?.length || 0}
                    </p>
                  </div>
                  <span className="font-mono font-black px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                    v{p.recipeVersion || 1}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4">
            <h2 className="font-bold text-base">
              {selectedRecipe ? `${selectedRecipe.name} — Substitutions & Version History` : 'Select a dish to manage'}
            </h2>
            {selectedRecipe && (
              <>
                <form onSubmit={handleAddSubstitution} className="space-y-2.5 text-xs border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={subForm.originalIngredient}
                      onChange={(e) => setSubForm((f) => ({ ...f, originalIngredient: e.target.value }))}
                      placeholder="Original (e.g. Bun)"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      required
                      value={subForm.substituteIngredient}
                      onChange={(e) => setSubForm((f) => ({ ...f, substituteIngredient: e.target.value }))}
                      placeholder="Substitute (e.g. Lettuce Wrap)"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                    <input
                      type="number"
                      min={0}
                      value={subForm.extraPricePKR}
                      onChange={(e) => setSubForm((f) => ({ ...f, extraPricePKR: e.target.value }))}
                      placeholder="Extra PKR"
                      className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                    />
                  </div>
                  <input
                    type="text"
                    value={changeSummary}
                    onChange={(e) => setChangeSummary(e.target.value)}
                    placeholder="Version commit note"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                  />
                  <button type="submit" className="bg-[#DC2626] text-white px-4 py-2 rounded-xl font-black">
                    Save Substitution & Commit Version
                  </button>
                </form>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {versions.map((v) => (
                    <div key={v._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex justify-between items-center">
                      <div>
                        <p className="font-black">v{v.versionNumber} — {v.changeSummary}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(v.createdAt).toLocaleString()} • Subs: {v.substitutions?.length || 0}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRollback(selectedRecipe._id, v.versionNumber)}
                        className="px-3 py-1 rounded-lg bg-[#F59E0B] text-[#0F172A] font-bold"
                      >
                        Rollback
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 3. FOOD PREP WASTE TRACKING */}
      {tab === 'waste' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form onSubmit={handleCreateWaste} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-3 text-xs h-fit">
            <h2 className="font-bold text-base">Record Prep / Spoilage Waste</h2>
            <select
              value={wasteForm.inventoryItemId}
              onChange={(e) => setWasteForm((f) => ({ ...f, inventoryItemId: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            >
              <option value="">-- Optional Linked Ingredient --</option>
              {inventoryItems.map((inv) => (
                <option key={inv._id} value={inv._id}>
                  {inv.name} ({inv.quantity} {inv.unit})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={wasteForm.itemName}
              onChange={(e) => setWasteForm((f) => ({ ...f, itemName: e.target.value }))}
              placeholder="Item description (auto-filled if ingredient chosen)"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={wasteForm.quantity}
                onChange={(e) => setWasteForm((f) => ({ ...f, quantity: e.target.value }))}
                placeholder="Qty"
                className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
              <input
                type="number"
                min="0"
                value={wasteForm.estimatedCostPKR}
                onChange={(e) => setWasteForm((f) => ({ ...f, estimatedCostPKR: e.target.value }))}
                placeholder="Est. Loss PKR"
                className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={wasteForm.reason}
                onChange={(e) => setWasteForm((f) => ({ ...f, reason: e.target.value }))}
                className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <option value="Prep Trim">Prep Trim</option>
                <option value="Overcooked">Overcooked</option>
                <option value="Spoilage">Spoilage</option>
                <option value="Dropped">Dropped</option>
                <option value="Expired">Expired</option>
              </select>
              <select
                value={wasteForm.station}
                onChange={(e) => setWasteForm((f) => ({ ...f, station: e.target.value }))}
                className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              >
                <option value="Prep Line">Prep Line</option>
                <option value="Burger">Burger</option>
                <option value="Pizza">Pizza</option>
                <option value="BBQ">BBQ</option>
                <option value="Drinks">Drinks</option>
              </select>
            </div>
            <button type="submit" className="w-full bg-[#DC2626] text-white py-2.5 rounded-xl font-black">
              Log Waste & Deduct Stock
            </button>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-base">Waste Audit Ledger</h2>
              <span className="bg-red-100 dark:bg-red-950/50 text-[#DC2626] px-3 py-1 rounded-full text-xs font-black">
                Total Loss: {formatPKR(wasteTotalPKR)}
              </span>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {wasteLogs.map((w) => (
                <div key={w._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex justify-between items-center">
                  <div>
                    <p className="font-bold">{w.itemName} ({w.quantity} {w.unit})</p>
                    <p className="text-[11px] text-slate-500">
                      {w.station} • {w.reason} • By {w.recordedByName || 'Staff'}
                    </p>
                  </div>
                  <span className="font-black text-[#DC2626]">-{formatPKR((w.estimatedCostPaisa || 0) / 100)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. CHECKLISTS & EQUIPMENT MAINTENANCE */}
      {tab === 'checklists' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold text-base">Opening / Closing / Safety Checklists</h2>
              <div className="flex gap-2">
                <select
                  value={checklistType}
                  onChange={(e) => setChecklistType(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <option value="Opening">Opening</option>
                  <option value="Closing">Closing</option>
                  <option value="Daily Sanitation">Daily Sanitation</option>
                  <option value="Food Safety">Food Safety</option>
                </select>
                <button
                  type="button"
                  onClick={handleCreateChecklist}
                  className="bg-[#DC2626] text-white px-3 py-1.5 rounded-xl text-xs font-bold"
                >
                  + Start Checklist
                </button>
              </div>
            </div>
            <div className="space-y-4 max-h-[450px] overflow-y-auto">
              {checklists.map((cl) => (
                <div key={cl._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-black">{cl.title}</span>
                    <span className={`px-2 py-0.5 rounded-full font-bold ${cl.status === 'Completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-800'}`}>
                      {cl.completionPercent}% • {cl.status}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {cl.items.map((it) => (
                      <label key={it._id} className="flex items-start gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(it.completed)}
                          onChange={() => handleToggleChecklistItem(cl._id, it._id)}
                          className="mt-0.5 rounded accent-[#DC2626]"
                        />
                        <span className={it.completed ? 'line-through text-slate-400' : ''}>{it.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-5 space-y-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#F59E0B]" /> Equipment Maintenance Schedule
            </h2>
            <form onSubmit={handleCreateEquipment} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                required
                value={eqForm.equipmentName}
                onChange={(e) => setEqForm((f) => ({ ...f, equipmentName: e.target.value }))}
                placeholder="Equipment (e.g. Pizza Deck Oven)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
              <input
                type="date"
                required
                value={eqForm.nextDueDate}
                onChange={(e) => setEqForm((f) => ({ ...f, nextDueDate: e.target.value }))}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
              />
              <button type="submit" className="sm:col-span-2 bg-[#0F172A] dark:bg-[#F59E0B] dark:text-[#0F172A] text-white py-2 rounded-xl font-black">
                Schedule Maintenance
              </button>
            </form>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {equipment.map((eq) => (
                <div key={eq._id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs flex justify-between items-center">
                  <div>
                    <p className="font-bold flex items-center gap-1.5">
                      {eq.equipmentName}
                      {eq.status === 'Overdue' && <AlertTriangle className="w-3.5 h-3.5 text-[#DC2626]" />}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Next Due: {new Date(eq.nextDueDate).toLocaleDateString()} • Every {eq.intervalDays}d
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCompleteService(eq._id)}
                    className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. SHIFT HANDOVER REPORTS */}
      {tab === 'handover' && (
        <div className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-3xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-lg">Automated Shift Handover Reports</h2>
              <p className="text-xs text-slate-500">Snapshots POS cash variance, checklist compliance, prep waste cost & kitchen queue state</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="border border-slate-200 dark:border-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 no-print"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 no-print">
            <input
              type="text"
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder="Manager shift handover remarks (e.g. Evening grill team prepped 40 patties)"
              className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs"
            />
            <button
              type="button"
              onClick={handleGenerateHandover}
              className="bg-[#DC2626] text-white px-5 py-2.5 rounded-xl font-black text-xs"
            >
              Generate Shift Handover Report
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {handovers.map((h) => (
              <div key={h._id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                <div className="flex justify-between font-black">
                  <span>{h.shiftLabel} ({h.shiftDate})</span>
                  <span className="text-[#DC2626]">{formatPKR((h.metrics?.grossSalesPaisa || 0) / 100)}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>Orders: <strong>{h.metrics?.ordersCount}</strong></span>
                  <span>Completed: <strong>{h.metrics?.completedOrdersCount}</strong></span>
                  <span>Pending KDS: <strong>{h.metrics?.pendingKitchenCount}</strong></span>
                  <span>Checklists: <strong>{h.metrics?.checklistsCompleted}/{h.metrics?.checklistsTotal}</strong></span>
                  <span>Waste Cost: <strong>{formatPKR((h.metrics?.wasteCostPaisa || 0) / 100)}</strong></span>
                  <span>Overdue Equip: <strong>{h.metrics?.overdueEquipmentCount}</strong></span>
                </div>
                {h.handoverNotes && <p className="italic text-[11px] text-slate-500">"{h.handoverNotes}"</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOperations;
