import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartItem = {
  id: number;
  title: string;
  instructor: string;
  price: number;
  originalPrice: number;
  color: string;
  category: string;
  // The student wants the course's printed book too. Only a choice: the book
  // and its price are looked up on the server at checkout.
  withBook?: boolean;
};

type CartState = {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (id: number) => void;
  setWithBook: (id: number, withBook: boolean) => void;
  clear: () => void;
  hasItem: (id: number) => boolean;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (item) =>
        set((s) =>
          s.items.some((i) => i.id === item.id)
            ? { items: s.items.map((i) => (i.id === item.id ? { ...i, withBook: item.withBook } : i)) }
            : { items: [...s.items, item] }
        ),
      removeItem: (id) =>
        set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
      setWithBook: (id, withBook) =>
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, withBook } : i)) })),
      clear: () => set({ items: [] }),
      hasItem: (id) => get().items.some((i) => i.id === id),
    }),
    { name: "warit-cart" }
  )
);
