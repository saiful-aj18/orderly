'use client';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const StoreContext = createContext(null);
export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside StoreProvider');
  return value;
}

export default function StoreProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem('orderly_cart') || '[]')); } catch { setCart([]); }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) localStorage.setItem('orderly_cart', JSON.stringify(cart)); }, [cart, ready]);
  const addToCart = (product) => setCart((old) => {
    const found = old.find((item) => item._id === product._id);
    return found ? old.map((item) => item._id === product._id ? { ...item, quantity: item.quantity + 1 } : item) : [...old, { ...product, quantity: 1 }];
  });
  const changeQuantity = (id, quantity) => setCart((old) => quantity <= 0 ? old.filter((item) => item._id !== id) : old.map((item) => item._id === id ? { ...item, quantity } : item));
  const removeFromCart = (id) => setCart((old) => old.filter((item) => item._id !== id));
  const clearCart = () => setCart([]);
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const value = useMemo(() => ({ cart, addToCart, changeQuantity, removeFromCart, clearCart, itemCount, total }), [cart, itemCount, total]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
