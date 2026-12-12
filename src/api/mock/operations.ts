import type {
  Operation,
  OperationCreate,
  OperationFilters,
  OperationListResponse,
  OperationUpdate,
} from '../types';
import {
  adjustMockWalletBalance,
  delay,
  getMockOperations,
  saveMockOperations,
} from './storage';

export const mockOperationsApi = {
  async getAllOperations(filters: Omit<OperationFilters, 'limit' | 'offset'> = {}): Promise<OperationListResponse> {
    return this.getOperations(filters);
  },

  async getOperations(filters: OperationFilters = {}): Promise<OperationListResponse> {
    await delay();
    let operations = getMockOperations();

    if (filters.currency) {
      operations = operations.filter((o) => o.currency === filters.currency);
    }
    if (filters.category_id && filters.category_id !== 'all') {
      operations = operations.filter((o) => o.category_id === filters.category_id);
    }
    if (filters.type && filters.type !== ('all' as any)) {
      operations = operations.filter((o) => o.type === filters.type);
    }
    if (filters.from_date) {
      operations = operations.filter((o) => o.date >= filters.from_date!);
    }
    if (filters.to_date) {
      operations = operations.filter((o) => o.date <= filters.to_date!);
    }

    return { operations };
  },

  async getOperationById(operationId: string): Promise<Operation> {
    await delay();
    const operations = getMockOperations();
    const operation = operations.find((o) => o.id === operationId);
    if (!operation) {
      throw new Error(`Операция с ID ${operationId} не найдена`);
    }
    return operation;
  },

  async createOperation(data: OperationCreate): Promise<Operation> {
    await delay();
    const operations = getMockOperations();
    const amountNum = Math.abs(parseFloat(String(data.amount)) || 0);
    const currency = data.currency || 'RUB';

    const newOperation: Operation = {
      id: `op-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      description: data.description || 'Без описания',
      amount: amountNum.toFixed(2),
      type: data.type,
      date: data.date || new Date().toISOString().split('T')[0],
      category_id: data.category_id,
      currency,
    };

    const delta = data.type === 'income' ? amountNum : -amountNum;
    adjustMockWalletBalance(currency, delta);

    saveMockOperations([newOperation, ...operations]);
    return newOperation;
  },

  async updateOperation(operationId: string, data: OperationUpdate): Promise<Operation> {
    await delay();
    const operations = getMockOperations();
    const index = operations.findIndex((o) => o.id === operationId);
    if (index === -1) {
      throw new Error(`Операция с ID ${operationId} не найдена`);
    }

    const oldOp = operations[index];
    const oldAmount = Math.abs(parseFloat(oldOp.amount) || 0);
    const oldSigned = oldOp.type === 'income' ? oldAmount : -oldAmount;

    const newType = data.type || oldOp.type;
    const newAmount =
      data.amount !== undefined && data.amount !== null
        ? Math.abs(parseFloat(String(data.amount)) || 0)
        : oldAmount;
    const newCurrency = data.currency || oldOp.currency;
    const newSigned = newType === 'income' ? newAmount : -newAmount;

    if (newCurrency === oldOp.currency) {
      const diff = newSigned - oldSigned;
      if (diff !== 0) adjustMockWalletBalance(newCurrency, diff);
    } else {
      adjustMockWalletBalance(oldOp.currency, -oldSigned);
      adjustMockWalletBalance(newCurrency, newSigned);
    }

    const updatedOp: Operation = {
      ...oldOp,
      description: data.description !== undefined && data.description !== null ? data.description : oldOp.description,
      amount: newAmount.toFixed(2),
      type: newType,
      date: data.date || oldOp.date,
      category_id: data.category_id || oldOp.category_id,
      currency: newCurrency,
    };

    operations[index] = updatedOp;
    saveMockOperations(operations);
    return updatedOp;
  },

  async deleteOperation(operationId: string): Promise<void> {
    await delay();
    const operations = getMockOperations();
    const opToDelete = operations.find((o) => o.id === operationId);
    if (opToDelete) {
      const amountNum = Math.abs(parseFloat(opToDelete.amount) || 0);
      const rollback = opToDelete.type === 'income' ? -amountNum : amountNum;
      adjustMockWalletBalance(opToDelete.currency, rollback);
    }

    saveMockOperations(operations.filter((o) => o.id !== operationId));
  },
};
