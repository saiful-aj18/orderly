'use client';

/**
 * - Discount aware: a cart item's `price` is ALWAYS the final (discounted)
 *   price, `originalPrice` keeps the old one. Cart / checkout pages therefore
 *   work without any change.
 * - Cart items store a small image (faster cart page).
 * - On first load the cart is re-synced with the live menu, so old localStorage
 *   items never show an outdated price or a deleted product.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { getFinalPrice, normalizeDiscount } from '@/lib/pricing';
import { optimizeImage } from '@/lib/image';

const StoreContext = createContext(null);

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

// Turns a menu product into a cart line (price = final price).
function toCartItem(product, quantity = 1) {
  return {
    _id: product._id,
    name: product.name,
    category: product.category,
    image: optimizeImage(product.image, 320),
    price: getFinalPrice(product),
    originalPrice: Number(product.price) || 0,
    discountPercent: normalizeDiscount(product.discountPercent),
    isAvailable: product.isAvailable !== false && product.inStock !== false,
    quantity,
  };
}

export default function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [ready, setReady] = useState(false);

  // Load the saved cart, then re-sync it once with the live menu so old
  // localStorage items never show an outdated price or a removed product.
  useEffect(() => {
    let cancelled = false;
    let saved = [];

    try {
      const parsed = JSON.parse(localStorage.getItem('orderly_cart') || '[]');
      saved = Array.isArray(parsed) ? parsed : [];
    } catch {
      saved = [];
    }

    setCart(saved);
    setReady(true);

    if (saved.length) {
      fetch('/api/products')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          // Demo menu ids are not real products: leave the cart alone.
          if (cancelled || !data || data.mode !== 'database') return;
          if (!Array.isArray(data.products)) return;

          const live = new Map(data.products.map((p) => [p._id, p]));

          setCart((latest) =>
            latest
              // drop deleted / unavailable products (the order API would reject them)
              .filter((item) => {
                const fresh = live.get(item._id);
                return fresh && fresh.isAvailable !== false && fresh.inStock !== false;
              })
              .map((item) => toCartItem(live.get(item._id), item.quantity))
          );
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Save the cart.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem('orderly_cart', JSON.stringify(cart));
    } catch {
      // storage full / blocked: ignore
    }
  }, [cart, ready]);

  const addToCart = useCallback((product) => {
    setCart((old) => {
      const found = old.find((item) => item._id === product._id);

      if (found) {
        return old.map((item) =>
          item._id === product._id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...old, toCartItem(product, 1)];
    });
  }, []);

  const changeQuantity = useCallback((id, quantity) => {
    setCart((old) =>
      quantity <= 0
        ? old.filter((item) => item._id !== id)
        : old.map((item) => (item._id === id ? { ...item, quantity } : item))
    );
  }, []);

  const removeFromCart = useCallback((id) => {
    setCart((old) => old.filter((item) => item._id !== id));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const value = useMemo(
    () => ({
      cart,
      addToCart,
      changeQuantity,
      removeFromCart,
      clearCart,
      itemCount,
      total,
    }),
    [cart, addToCart, changeQuantity, removeFromCart, clearCart, itemCount, total]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}