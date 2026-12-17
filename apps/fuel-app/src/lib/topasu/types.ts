export type FuelProduct = {
  code: string;
  name: string;
  unit: string;
  price_kobo: number;
};

export type Station = {
  id: string;
  name: string;
  area: string;
  address: string;
  lat: number;
  lng: number;
  status: string;
  partner_tier: string;
};

export type Pump = {
  id: string;
  station_id: string;
  pump_number: string;
  product_code: string;
  status: string;
};

export type StationWithMeta = Station & {
  pumps: Pump[];
  distance_km?: number;
};

export type WalletSnapshot = {
  points: number;
  fuel_credit_kobo: number;
  referral_code: string;
  kyc_status: string;
  display_name: string | null;
  phone: string | null;
  pin_set: boolean;
  first_purchase_done: boolean;
};

export type LedgerEntry = {
  id: number;
  entry_type: string;
  points: number;
  description: string;
  ref_type: string | null;
  ref_id: string | null;
  created_at: string;
};

export type FuelTx = {
  id: string;
  station_id: string;
  station_name: string;
  station_area: string;
  pump_id: string;
  pump_number: string;
  product_code: string;
  litres: string;
  amount_kobo: number;
  payment_method: string;
  rewards_applied: number;
  points_earned: number;
  status: string;
  risk_score: number;
  fleet_vehicle_id: string | null;
  created_at: string;
};

export type RewardRule = {
  id: number;
  code: string;
  name: string;
  naira_per_point: number;
  multiplier: string;
  bonus_points: number;
  active: boolean;
  rule_window: string;
  notes: string | null;
};

export type MerchantTicket = {
  id: string;
  station_id: string;
  station_name: string;
  pump_id: string;
  pump_number: string;
  product_code: string;
  litres: string | null;
  amount_kobo: number;
  code: string;
  status: string;
  created_at: string;
};

export type FleetVehicle = {
  id: string;
  plate: string;
  label: string;
  monthly_limit_kobo: number;
  driver_name: string | null;
  spent_kobo: number;
};

export type FleetSnapshot = {
  id: string;
  company_name: string;
  vehicles: FleetVehicle[];
};

export const PRODUCT_LABEL: Record<string, string> = {
  PMS: "PMS · Petrol",
  AGO: "AGO · Diesel",
  DPK: "DPK · Kerosene",
  JET: "Jet A1",
};

export const ENTRY_LABEL: Record<string, string> = {
  REWARD_EARNED: "Fuel reward",
  REWARD_REDEEMED: "Redeemed",
  REFERRAL_BONUS: "Referral",
  PROMOTIONAL_BONUS: "Promotion",
  WELCOME_BONUS: "Welcome",
  FIRST_FILL: "First fill",
  FLEET_BONUS: "Fleet",
};
