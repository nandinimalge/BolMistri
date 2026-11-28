import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { defaultRates, type JobItem, type RateItem } from "@/lib/garage";
import { STORAGE_KEY, addPayment, decodeRecords, encodeRecords, type Transaction } from "@/lib/business";

type StateSetter<T> = Dispatch<SetStateAction<T>>;
type BusinessContextValue = {
  transactions: Transaction[]; ready: boolean; storageError: string;
  saveBill: (bill: Transaction) => Transaction;
  setShareStatus: (id: string, status: Transaction["shareStatus"]) => void;
  receivePayment: (id: string, amount: number, paymentId: string) => void;
  items: JobItem[]; setItems: StateSetter<JobItem[]>;
  rates: RateItem[]; setRates: StateSetter<RateItem[]>;
  customer: string; setCustomer: StateSetter<string>;
  vehicle: string; setVehicle: StateSetter<string>;
  phone: string; setPhone: StateSetter<string>;
};
const BusinessContext = createContext<BusinessContextValue | null>(null);
export function BusinessProvider({ children }: { children: ReactNode }) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [items, setItems] = useState<JobItem[]>([]);
  const [rates, setRates] = useState(defaultRates);
  const [customer, setCustomer] = useState("Rahul Sharma");
  const [vehicle, setVehicle] = useState("Honda Activa 6G");
  const [phone, setPhone] = useState("9876543210");
  const initialized = useRef(false);
  useEffect(() => {
    function load() {
      try {
        setTransactions(decodeRecords(localStorage.getItem(STORAGE_KEY)));
        setStorageError(""); setReady(true); initialized.current = true;
      } catch {
        setStorageError("Saved history could not be read. Existing records are untouched; saving is disabled. Check browser storage permissions or restore your history.");
        setReady(false); initialized.current = false;
      }
    }
    load();
    const sync = (e: StorageEvent) => { if (e.key === STORAGE_KEY || e.key === null) load(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function write(update: (current: Transaction[]) => Transaction[]) {
    if (!initialized.current) throw new Error("History is unavailable. Your job card has not been cleared.");
    try {
      const current = decodeRecords(localStorage.getItem(STORAGE_KEY));
      const next = update(current);
      localStorage.setItem(STORAGE_KEY, encodeRecords(next));
      setTransactions(next); setStorageError("");
      return next;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save. Your records have not changed.";
      setStorageError(message); throw new Error(message);
    }
  }
  function saveBill(bill: Transaction) {
    const next = write((current) => current.some((row) => row.id === bill.id) ? current : [bill, ...current]);
    return next.find((row) => row.id === bill.id) ?? bill;
  }
  function setShareStatus(id: string, status: Transaction["shareStatus"]) {
    write((current) => current.map((bill) => bill.id === id ? { ...bill, shareStatus: status } : bill));
  }
  function receivePayment(id: string, amount: number, paymentId: string) {
    write((current) => {
      if (!current.some((bill) => bill.id === id)) throw new Error("Bill not found. Reload your history.");
      return current.map((bill) => bill.id === id ? addPayment(bill, amount, paymentId) : bill);
    });
  }
  return <BusinessContext.Provider value={{ transactions, ready, storageError, saveBill, setShareStatus, receivePayment, items, setItems, rates, setRates, customer, setCustomer, vehicle, setVehicle, phone, setPhone }}>{children}</BusinessContext.Provider>;
}
export function useBusiness() {
  const value = useContext(BusinessContext);
  if (!value) throw new Error("BusinessProvider is missing.");
  return value;
}