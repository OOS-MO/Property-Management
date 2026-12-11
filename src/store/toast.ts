import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'error' | 'warn';

export interface ToastItem {
  id: number;
  msg: string;
  type: ToastType;
}

interface ToastState {
  toasts: ToastItem[];
  push: (msg: string, type?: ToastType) => void;
  remove: (id: number) => void;
}

let seq = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (msg, type = 'info') => {
    const id = seq++;
    set({ toasts: [...get().toasts, { id, msg, type }] });
    setTimeout(() => get().remove(id), 3200);
  },
  remove: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

/** same call signature as rental.html: toast(msg, type) */
export function toast(msg: string, type: ToastType = 'info') {
  useToastStore.getState().push(msg, type);
}
