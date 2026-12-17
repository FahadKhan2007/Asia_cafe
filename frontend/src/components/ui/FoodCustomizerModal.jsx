import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, Check, Sparkles, Flame, GlassWater } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { formatPKR } from '../../utils/currency';

const SPICE_OPTIONS = ['Mild', 'Medium', 'Hot', 'Extra Hot'];

const FoodCustomizerModal = ({
  product,
  isOpen,
  onClose,
  editCartKey = null,
  initialSelection = null,
  onAddCustomItem = null
}) => {
  const { addToCart, updateCartItemCustomization } = useCart() || {};
  const { toast } = useToast();

  const sizes = product?.customizationOptions?.sizes || [];
  const addOnsList = product?.customizationOptions?.addOns || [];
  const drinkList = product?.customizationOptions?.drinkOptions || [];
  const removableList = product?.customizationOptions?.removableIngredients || [];

  const [selectedSize, setSelectedSize] = useState({ name: 'Regular', extraPrice: 0 });
  const [selectedAddOns, setSelectedAddOns] = useState([]);
  const [selectedDrink, setSelectedDrink] = useState(null);
  const [spiceChoice, setSpiceChoice] = useState('Medium');
  const [removedIngredients, setRemovedIngredients] = useState([]);
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const s = product.customizationOptions?.sizes || [];
    const drinks = product.customizationOptions?.drinkOptions || [];

    if (initialSelection) {
      const matchedSize = s.find((sz) => sz.name === initialSelection.size) || {
        name: initialSelection.size || 'Regular',
        extraPrice: initialSelection.sizeExtra || 0
      };
      setSelectedSize(matchedSize);
      setSelectedAddOns(initialSelection.addOns || []);
      const matchedDrink = drinks.find((d) => d.name === initialSelection.drinkChoice) || null;
      setSelectedDrink(matchedDrink);
      setSpiceChoice(initialSelection.spiceChoice || product.spiceLevel || 'Medium');
      setRemovedIngredients(initialSelection.removedIngredients || []);
      setSpecialInstructions(initialSelection.specialInstructions || '');
      setQuantity(initialSelection.quantity || 1);
    } else {
      setSelectedSize(s.length > 0 ? s[0] : { name: 'Regular', extraPrice: 0 });
      setSelectedAddOns([]);
      setSelectedDrink(drinks.length > 0 ? drinks[0] : null);
      setSpiceChoice(product.spiceLevel && product.spiceLevel !== 'None' ? product.spiceLevel : 'Mild');
      setRemovedIngredients([]);
      setSpecialInstructions('');
      setQuantity(1);
    }
  }, [product, isOpen, initialSelection]);

  if (!isOpen || !product) return null;

  const toggleAddOn = (addOn) => {
    setSelectedAddOns((prev) =>
      prev.some((a) => a.name === addOn.name) ? prev.filter((a) => a.name !== addOn.name) : [...prev, addOn]
    );
  };

  const toggleRemoved = (ing) => {
    setRemovedIngredients((prev) => (prev.includes(ing) ? prev.filter((i) => i !== ing) : [...prev, ing]));
  };

  const basePrice =
    product.discountPrice && product.discountPrice > 0 && product.discountPrice < product.price
      ? Number(product.discountPrice)
      : Number(product.price);

  const sizeExtra = Number(selectedSize?.extraPrice) || 0;
  const drinkExtra = Number(selectedDrink?.extraPrice) || 0;
  const addOnsExtra = selectedAddOns.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  const unitPrice = basePrice + sizeExtra + drinkExtra + addOnsExtra;
  const totalPrice = unitPrice * quantity;

  const handleConfirm = () => {
    const customizationPayload = {
      size: selectedSize?.name || 'Regular',
      sizeExtra,
      drinkChoice: selectedDrink?.name || '',
      drinkExtra,
      spiceChoice: product.spiceLevel === 'None' ? '' : spiceChoice,
      addOns: selectedAddOns,
      removedIngredients,
      specialInstructions
    };

    if (onAddCustomItem) {
      onAddCustomItem(product, quantity, customizationPayload, unitPrice);
      toast.success(`Added ${quantity}x ${product.name}!`);
      onClose();
      return;
    }

    if (editCartKey) {
      updateCartItemCustomization(editCartKey, product, customizationPayload);
      toast.success(`Updated customization for ${product.name}`);
    } else {
      addToCart(product, quantity, customizationPayload);
      toast.success(`Added ${quantity}x ${product.name} to cart!`);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-[#1E293B] w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-700 my-6">
        {/* Header Image */}
        <div className="relative h-44 sm:h-52 bg-slate-900">
          <img src={product.image} alt={product.name} className="w-full h-full object-cover opacity-90" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-4 right-4 bg-white/90 dark:bg-slate-900/80 text-[#0F172A] dark:text-white p-2 rounded-full shadow-lg hover:scale-105 transition-transform"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="absolute bottom-4 left-5 right-5 text-white">
            <span className="inline-flex items-center gap-1 bg-[#DC2626] text-white text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full mb-1.5">
              <Sparkles className="w-3 h-3" /> Customize Your Meal
            </span>
            <h3 className="font-heading font-black text-xl sm:text-2xl leading-tight">{product.name}</h3>
            <p className="text-xs text-slate-300 mt-0.5">Base price: {formatPKR(basePrice)}</p>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="p-5 sm:p-6 max-h-[60vh] overflow-y-auto space-y-5">
          {/* Sizes */}
          {sizes.length > 0 && (
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Choose Size / Portion
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {sizes.map((s) => {
                  const active = selectedSize?.name === s.name;
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => setSelectedSize(s)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        active
                          ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 text-[#0F172A] dark:text-white ring-2 ring-[#DC2626]/20'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      <p className="font-bold text-xs">{s.name}</p>
                      <p className="text-[11px] font-semibold text-[#DC2626] dark:text-[#F59E0B] mt-0.5">
                        {s.extraPrice > 0 ? `+${formatPKR(s.extraPrice)}` : 'Included'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Spice Level */}
          {product.spiceLevel !== 'None' && (
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#DC2626]" /> Spice Level
              </h4>
              <div className="flex flex-wrap gap-2">
                {SPICE_OPTIONS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpiceChoice(sp)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all ${
                      spiceChoice === sp
                        ? 'bg-[#DC2626] border-[#DC2626] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Drink Selection */}
          {drinkList.length > 0 && (
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5 flex items-center gap-1.5">
                <GlassWater className="w-3.5 h-3.5 text-[#F59E0B]" /> Pair with Drink (Optional)
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedDrink(null)}
                  className={`p-2.5 rounded-xl border text-xs font-bold text-left ${
                    !selectedDrink
                      ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 text-[#0F172A] dark:text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  No Drink Added
                </button>
                {drinkList.map((d) => {
                  const active = selectedDrink?.name === d.name;
                  return (
                    <button
                      key={d.name}
                      type="button"
                      onClick={() => setSelectedDrink(d)}
                      className={`p-2.5 rounded-xl border text-xs text-left flex items-center justify-between ${
                        active
                          ? 'border-[#DC2626] bg-red-50 dark:bg-red-950/30 text-[#0F172A] dark:text-white font-bold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{d.name}</span>
                      <span className="text-[#DC2626] dark:text-[#F59E0B] font-bold">
                        {d.extraPrice > 0 ? `+${formatPKR(d.extraPrice)}` : 'Free'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Extra Toppings / Sauces */}
          {addOnsList.length > 0 && (
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Extra Toppings, Cheese & Sauces
              </h4>
              <div className="space-y-2">
                {addOnsList.map((addon) => {
                  const checked = selectedAddOns.some((a) => a.name === addon.name);
                  return (
                    <button
                      key={addon.name}
                      type="button"
                      onClick={() => toggleAddOn(addon)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        checked
                          ? 'border-[#F59E0B] bg-amber-50 dark:bg-amber-950/20 text-[#0F172A] dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            checked
                              ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0F172A]'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <span className="text-xs font-bold">{addon.name}</span>
                      </div>
                      <span className="text-xs font-bold text-[#DC2626] dark:text-[#F59E0B]">
                        +{formatPKR(addon.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Removable Ingredients */}
          {removableList.length > 0 && (
            <div>
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Customize Ingredients
              </h4>
              <div className="flex flex-wrap gap-2">
                {removableList.map((ing) => {
                  const active = removedIngredients.includes(ing);
                  return (
                    <button
                      key={ing}
                      type="button"
                      onClick={() => toggleRemoved(ing)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        active
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {active ? `✓ ${ing}` : ing}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Special Cooking Instructions */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Special Cooking Instructions
            </h4>
            <textarea
              rows={2}
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="e.g., Extra crispy fries, sauce on the side, well done..."
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:border-[#DC2626]"
            />
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="p-4 sm:p-5 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 flex flex-col sm:flex-row items-center justify-between gap-3">
          {!editCartKey && (
            <div className="flex items-center gap-3 bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 rounded-xl px-2 py-1">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#DC2626]"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="font-black text-sm text-[#0F172A] dark:text-white min-w-[20px] text-center">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#DC2626]"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleConfirm}
            className="w-full sm:flex-1 bg-[#DC2626] hover:bg-[#B91C1C] text-white py-3.5 px-6 rounded-xl font-black text-sm flex items-center justify-between shadow-lg shadow-[#DC2626]/25 transition-all active:scale-95"
          >
            <span>{editCartKey ? 'Save Customization' : 'Add to Cart'}</span>
            <span className="bg-[#F59E0B] text-[#0F172A] px-2.5 py-0.5 rounded-lg text-xs font-black">
              {formatPKR(totalPrice)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default FoodCustomizerModal;
