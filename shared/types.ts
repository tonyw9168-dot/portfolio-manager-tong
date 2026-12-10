/**
 * Unified type exports
 * Import shared types from this single entry point.
 */

export type * from "../drizzle/schema";
export * from "./_core/errors";

/** Stable API shapes shared by TiDB and local JSON storage. */
export interface RealEstateDTO {
  id: number;
  name: string;
  propertyType: string;
  address?: string;
  area?: string;
  purchaseDate?: string;
  purchasePrice?: string;
  currentValue: string;
  currency: string;
  ownership?: string;
  loanBalance?: string;
  monthlyPayment?: string;
  notes?: string;
}

export interface MajorExpenseDTO {
  id: number;
  expenseDate: string;
  title: string;
  category: string;
  amount: string;
  currency: string;
  paymentMethod?: string;
  familyMember?: string;
  isRecurring: boolean;
  notes?: string;
}
