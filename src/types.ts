/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ResellerPrice {
  resellerName: string;
  price: number;
}

export interface BudgetProduct {
  id: string;
  name: string;
  quantity: number;
  prices: ResellerPrice[];
}

export interface Budget {
  id: string;
  title: string;
  createdAt: number;
  products: BudgetProduct[];
  resellers: string[];
}

export interface AISummary {
  bestOverall: string;
  savingsOpportunity: number;
  strategy: string;
  itemHighlights: {
    productName: string;
    bestReseller: string;
    saving: number;
  }[];
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
}
