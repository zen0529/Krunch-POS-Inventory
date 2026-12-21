export type StoreAccess = {
  storeId: string;
  userId: string;
  role: 'owner' | 'cashier' | 'kitchen';
  storeName: string;
};
