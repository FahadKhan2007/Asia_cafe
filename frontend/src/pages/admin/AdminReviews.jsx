import React, { useState, useEffect } from 'react';
import { Star, Trash2, CheckCircle2, EyeOff } from 'lucide-react';
import API from '../../api/api';
import { useToast } from '../../context/ToastContext';

const AdminReviews = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const loadReviews = async () => {
    setLoading(true);
    try {
      const { data } = await API.get('/reviews');
      setReviews(data.reviews || []);
    } catch {
      toast.error('Failed to load reviews');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, []);

  const handleStatus = async (id, status) => {
    try {
      await API.put(`/reviews/${id}/status`, { status });
      toast.success(`Review marked ${status}`);
      loadReviews();
    } catch {
      toast.error('Status update failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this review permanently?')) return;
    try {
      await API.delete(`/reviews/${id}`);
      toast.info('Review deleted');
      loadReviews();
    } catch {
      toast.error('Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading font-black text-2xl flex items-center gap-2">
          <Star className="w-6 h-6 text-[#F59E0B] fill-[#F59E0B]" /> Review Moderation ({reviews.length})
        </h1>
        <p className="text-xs text-slate-500">Approve, hide, or remove customer product reviews</p>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white dark:bg-[#1E293B] animate-pulse" />
      ) : (
        <div className="space-y-3">
          {reviews.map((r) => (
            <div key={r._id} className="bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">{r.product?.name || 'Menu Item'}</span>
                  <span className="text-xs font-black text-[#F59E0B]">{r.rating} ★</span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${r.status === 'hidden' ? 'bg-red-100 text-[#DC2626]' : 'bg-emerald-100 text-emerald-700'}`}>
                    {r.status || 'approved'}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-500">By {r.userName}</p>
                {r.title && <p className="text-xs font-bold">{r.title}</p>}
                <p className="text-xs text-slate-600 dark:text-slate-300">{r.comment}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button onClick={() => handleStatus(r._id, 'approved')} className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </button>
                <button onClick={() => handleStatus(r._id, 'hidden')} className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1">
                  <EyeOff className="w-3.5 h-3.5" /> Hide
                </button>
                <button onClick={() => handleDelete(r._id)} className="p-2 text-slate-400 hover:text-[#DC2626]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminReviews;
