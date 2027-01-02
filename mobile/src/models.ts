export type StoreRole = "owner" | "manager" | "seller";

export type PermissionSet = {
  viewStore: boolean;
  viewInventory: boolean;
  sellProducts: boolean;
  viewLandingPrice: boolean;
  mutateInventory: boolean;
  viewAllSales: boolean;
  editStore: boolean;
  manageSellers: boolean;
  manageManagers: boolean;
  regenerateEntryCode: boolean;
};

export type User = {
  id: number;
  fname: string;
  lname: string;
  email: string | null;
  emailVerifiedAt: string | null;
  phoneNumber: string | null;
  role: string;
};

export type Store = {
  id: number;
  storeName: string;
  storeRole: StoreRole;
  storeImage: string | null;
  description: string | null;
  telegramName: string | null;
  telegramLink: string | null;
  telegramId: string | null;
  instagram: string | null;
};

export type Session = {
  user: User;
  store: Store | null;
  onboardingRequired: boolean;
  permissions: PermissionSet;
};

export type StoreMember = {
  userId: number;
  fname: string;
  lname: string;
  phoneNumber: string;
  email: string | null;
  role: StoreRole;
  joinedAt: string;
};

export type StoreInvitation = {
  id: number;
  role: Exclude<StoreRole, "owner">;
  storeId: number;
  storeName: string;
  createdAt: string;
};

export type JoinRequest = {
  id: number;
  userId: number;
  fname: string;
  lname: string;
  phoneNumber: string;
  requestedAt: string;
};
export type Photo = {
  id?: number;
  path?: string;
  name?: string;
  type?: string;
  data?: string;
  tempId?: string;
  uri?: string;
};
export type StockBox = { id?: number; sizeRange: string; quantity: number };
export type Product = {
  id: number;
  variantId: number;
  artNo: string;
  name: string;
  type: string;
  seasons: string[];
  colour: string;
  material: string;
  price: number;
  landingPrice: number | null;
  quantity: number;
  inventory: { size: string | number; quantity: number }[];
  boxStock: StockBox[];
  images: Photo[];
  stockAdditions: {
    id: number;
    stockType: string;
    size: string;
    sizeRange: string;
    quantity: number;
    isCancelled: boolean;
    addedAt: string;
    addedBy: string;
  }[];
};
export type Meta = {
  types: string[];
  shoeTypes?: string[];
  seasons: string[];
  sizes: string[];
  colours: string[];
  materials: string[];
};
export type Sale = {
  id: string;
  saleType: "pair" | "box";
  size: string | number;
  quantity: number;
  soldPrice: number;
  landingPrice: number | null;
  soldAt: string;
  isCancelled: boolean;
  artNo: string;
  name: string;
  colour: string;
  material: string;
  soldBy: string;
  imagePath: string | null;
};
export type TelegramOrder = {
  id: number;
  customerName: string;
  phoneNumber: string;
  latitude: number;
  longitude: number;
  deliveryMethod: "yandex" | "uzpost" | null;
  deliveryAddress: string | null;
  uzpostBranchIndex: string | null;
  uzpostBranchName: string | null;
  uzpostBranchAddress: string | null;
  status: "pending" | "confirmed" | "rejected";
  total: number;
  handledBy: number | null;
  handledAt: string | null;
  createdAt: string;
  items: TelegramOrderItem[];
};
export type TelegramOrderItem = {
  orderId: number;
  productId: number;
  variantId: number;
  artNo: string;
  name: string;
  colour: string;
  material: string;
  size: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  imagePath: string | null;
};
