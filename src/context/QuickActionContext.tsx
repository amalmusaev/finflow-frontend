import React, { createContext, useCallback, useContext, useState } from 'react';
import type { Currency, Operation } from '../api/types';
import { OperationDrawer } from '../components/OperationDrawer';

interface QuickActionContextValue {
  openCreateOperation: (defaultCurrency?: Currency) => void;
  openEditOperation: (operation: Operation) => void;
  refreshToken: number;
  triggerRefresh: () => void;
}

const QuickActionContext = createContext<QuickActionContextValue | undefined>(undefined);

export function QuickActionProvider({ children }: { children: React.ReactNode }) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingOperation, setEditingOperation] = useState<Operation | null>(null);
  const [preferredCurrency, setPreferredCurrency] = useState<Currency | undefined>(undefined);
  const [refreshToken, setRefreshToken] = useState(0);

  const triggerRefresh = useCallback(() => {
    setRefreshToken((prev) => prev + 1);
  }, []);

  const openCreateOperation = useCallback((defaultCurrency?: Currency) => {
    setEditingOperation(null);
    setPreferredCurrency(defaultCurrency);
    setIsDrawerOpen(true);
  }, []);

  const openEditOperation = useCallback((operation: Operation) => {
    setEditingOperation(operation);
    setPreferredCurrency(undefined);
    setIsDrawerOpen(true);
  }, []);

  const handleClose = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const handleSaved = useCallback(() => {
    setIsDrawerOpen(false);
    triggerRefresh();
  }, [triggerRefresh]);

  return (
    <QuickActionContext.Provider
      value={{
        openCreateOperation,
        openEditOperation,
        refreshToken,
        triggerRefresh,
      }}
    >
      {children}
      <OperationDrawer
        isOpen={isDrawerOpen}
        operation={editingOperation}
        preferredCurrency={preferredCurrency}
        onClose={handleClose}
        onSaved={handleSaved}
      />
    </QuickActionContext.Provider>
  );
}

export function useQuickActions(): QuickActionContextValue {
  const ctx = useContext(QuickActionContext);
  if (!ctx) {
    throw new Error('useQuickActions must be used within QuickActionProvider');
  }
  return ctx;
}
