import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { InventoryItem, HistoryRecord, OperationType, ItemSpec } from "./types";
import {
  loadItems,
  saveItems,
  loadHistory,
  saveHistory,
  addHistoryRecord,
  generateId,
  nowISO,
} from "./storage";

// ==================== State ====================

interface InventoryState {
  items: InventoryItem[];
  history: HistoryRecord[];
  isLoading: boolean;
}

type InventoryAction =
  | { type: "SET_LOADING"; payload: boolean }
  | { type: "SET_ITEMS"; payload: InventoryItem[] }
  | { type: "SET_HISTORY"; payload: HistoryRecord[] }
  | { type: "ADD_ITEM"; payload: InventoryItem }
  | { type: "UPDATE_ITEM"; payload: InventoryItem }
  | { type: "DELETE_ITEM"; payload: string }
  | { type: "ADD_HISTORY"; payload: HistoryRecord }
  | { type: "DELETE_HISTORY"; payload: string };

function reducer(state: InventoryState, action: InventoryAction): InventoryState {
  switch (action.type) {
    case "SET_LOADING":
      return { ...state, isLoading: action.payload };
    case "SET_ITEMS":
      return { ...state, items: action.payload };
    case "SET_HISTORY":
      return { ...state, history: action.payload };
    case "ADD_ITEM":
      return { ...state, items: [...state.items, action.payload] };
    case "UPDATE_ITEM":
      return {
        ...state,
        items: state.items.map((i) => (i.id === action.payload.id ? action.payload : i)),
      };
    case "DELETE_ITEM":
      return { ...state, items: state.items.filter((i) => i.id !== action.payload) };
    case "ADD_HISTORY":
      return { ...state, history: [action.payload, ...state.history].slice(0, 500) };
    case "DELETE_HISTORY":
      return { ...state, history: state.history.filter((h) => h.id !== action.payload) };
    default:
      return state;
  }
}

// ==================== Context ====================

interface InventoryContextValue {
  state: InventoryState;
  addItem: (data: Omit<InventoryItem, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  updateItem: (item: InventoryItem) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  adjustSpecQuantity: (
    itemId: string,
    specId: string,
    delta: number,
    operationType: OperationType,
    notes?: string
  ) => Promise<void>;
  deleteHistoryRecord: (id: string) => Promise<void>;
  getLowStockItems: () => InventoryItem[];
  getTodayOperationCount: () => number;
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    items: [],
    history: [],
    isLoading: true,
  });

  // 初始載入資料
  useEffect(() => {
    (async () => {
      dispatch({ type: "SET_LOADING", payload: true });
      const [items, history] = await Promise.all([loadItems(), loadHistory()]);
      dispatch({ type: "SET_ITEMS", payload: items });
      dispatch({ type: "SET_HISTORY", payload: history });
      dispatch({ type: "SET_LOADING", payload: false });
    })();
  }, []);

  const addItem = useCallback(
    async (data: Omit<InventoryItem, "id" | "createdAt" | "updatedAt">) => {
      const now = nowISO();
      const item: InventoryItem = {
        ...data,
        id: generateId(),
        createdAt: now,
        updatedAt: now,
      };
      dispatch({ type: "ADD_ITEM", payload: item });
      const updated = [...state.items, item];
      await saveItems(updated);
    },
    [state.items]
  );

  const updateItem = useCallback(
    async (item: InventoryItem) => {
      const updated = { ...item, updatedAt: nowISO() };
      dispatch({ type: "UPDATE_ITEM", payload: updated });
      const newItems = state.items.map((i) => (i.id === updated.id ? updated : i));
      await saveItems(newItems);
    },
    [state.items]
  );

  const deleteItem = useCallback(
    async (id: string) => {
      dispatch({ type: "DELETE_ITEM", payload: id });
      const newItems = state.items.filter((i) => i.id !== id);
      await saveItems(newItems);
    },
    [state.items]
  );

  const adjustSpecQuantity = useCallback(
    async (
      itemId: string,
      specId: string,
      delta: number,
      operationType: OperationType,
      notes?: string
    ) => {
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return;

      const spec = item.specs.find((s) => s.id === specId);
      if (!spec) return;

      const quantityBefore = spec.quantity;
      const quantityAfter = Math.max(0, quantityBefore + delta);
      const updatedSpec = { ...spec, quantity: quantityAfter };
      const updatedItem = {
        ...item,
        specs: item.specs.map((s) => (s.id === specId ? updatedSpec : s)),
        updatedAt: nowISO(),
      };

      dispatch({ type: "UPDATE_ITEM", payload: updatedItem });
      const newItems = state.items.map((i) => (i.id === updatedItem.id ? updatedItem : i));
      await saveItems(newItems);

      // 寫入操作紀錄
      const record: HistoryRecord = {
        id: generateId(),
        itemId,
        itemName: item.name,
        specId,
        specName: spec.name,
        operationType,
        quantityChange: quantityAfter - quantityBefore,
        quantityBefore,
        quantityAfter,
        notes,
        createdAt: nowISO(),
      };
      dispatch({ type: "ADD_HISTORY", payload: record });
      await addHistoryRecord(record);
    },
    [state.items]
  );

  const getLowStockItems = useCallback(() => {
    return state.items.filter((item) =>
      item.specs.some((spec) => spec.quantity <= spec.lowStockThreshold && spec.lowStockThreshold > 0)
    );
  }, [state.items]);

  const getTodayOperationCount = useCallback(() => {
    const today = new Date().toDateString();
    return state.history.filter(
      (r) => new Date(r.createdAt).toDateString() === today
    ).length;
  }, [state.history]);

  const deleteHistoryRecord = useCallback(
    async (id: string) => {
      dispatch({ type: "DELETE_HISTORY", payload: id });
      const newHistory = state.history.filter((h) => h.id !== id);
      await saveHistory(newHistory);
    },
    [state.history]
  );

  return (
    <InventoryContext.Provider
      value={{
        state,
        addItem,
        updateItem,
        deleteItem,
        adjustSpecQuantity,
        deleteHistoryRecord,
        getLowStockItems,
        getTodayOperationCount,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
}

export function useInventory(): InventoryContextValue {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory must be used within InventoryProvider");
  return ctx;
}
