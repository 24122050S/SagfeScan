export type ScanStatus = "RED" | "YELLOW" | "GREEN";

export interface UserProfile {
  id: string;
  name: string;
  avatar?: string;
  emergency_contact?: string;
  conditions: string[];
  active_ingredients: string[];
  allergies: string[];
}

export interface UserProfilesPayload {
  profiles: UserProfile[];
}

export interface MatchedSubstance {
  name: string;
  severity: "RED" | "YELLOW";
  reason: string;
}

export interface ProfileScanResult {
  profile_id: string;
  profile_name: string;
  status: ScanStatus;
  main_reason: string;
  advice: string;
  matched_substances: MatchedSubstance[];
}

export interface NutritionFactsData {
  basis_label?: string;
  energy_kcal?: number;
  sugars_g?: number;
  sodium_mg?: number;
  saturated_fat_g?: number;
  protein_g?: number;
  fiber_g?: number;
  is_liquid?: boolean;
}

export interface ScanAnalysisResponse {
  is_readable: boolean;
  unreadable_reason?: string;
  product_name: string;
  product_category: string;
  detected_ingredients: string[];
  beneficial_ingredients?: string[];
  nutrition_facts?: NutritionFactsData;
  profile_results: ProfileScanResult[];
  duration_ms?: number;
  mode?:
    | "gemini"
    | "demo"
    | "offline"
    | "barcode"
    | "catalog"
    | "community_cache";
  model_used?: string;
  barcode?: string;
  cache_revision?: number;
  stitched_frames_count?: number;
}

export interface ScanHistoryItem {
  id: string;
  timestamp: string;
  target_label: string;
  is_family_mode: boolean;
  thumbnail_data_url?: string;
  overall_status: ScanStatus;
  analysis: ScanAnalysisResponse;
}

export interface AppSettings {
  apiKey: string;
  model: string;
}

export interface ImageQualityReport {
  isLikelyBlurry: boolean;
  sharpnessScore: number;
  width: number;
  height: number;
}
