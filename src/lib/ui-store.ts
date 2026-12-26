import { create } from "zustand";
import { emptyFilters, type TourFilters } from "@/lib/catalog";

type UiState = {
  bookingOpen: boolean;
  bookingTourSlug: string | null;
  /** Departure date picked on a tour page, prefilled in the form. */
  bookingDate: string | null;
  /** Text prefilled in the notes, e.g. a waiting-list request. */
  bookingNote: string;
  filters: TourFilters;
  openBooking: (tourSlug?: string | null, date?: string | null, note?: string) => void;
  closeBooking: () => void;
  setFilters: (patch: Partial<TourFilters>) => void;
  clearFilters: () => void;
};

export const useUiStore = create<UiState>((set) => ({
  bookingOpen: false,
  bookingTourSlug: null,
  bookingDate: null,
  bookingNote: "",
  filters: emptyFilters,
  openBooking: (tourSlug = null, date = null, note = "") =>
    set({ bookingOpen: true, bookingTourSlug: tourSlug, bookingDate: date, bookingNote: note }),
  closeBooking: () => set({ bookingOpen: false, bookingTourSlug: null, bookingDate: null, bookingNote: "" }),
  setFilters: (patch) =>
    set((state) => ({ filters: { ...state.filters, ...patch } })),
  clearFilters: () => set({ filters: emptyFilters }),
}));

export function scrollToId(id: string) {
  const node = document.getElementById(id);
  if (!node) return;
  node.scrollIntoView({ behavior: "smooth", block: "start" });
}
