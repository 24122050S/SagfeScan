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
  /** Nhãn khẩu phần chuẩn (VD: "Trên 100ml", "Trên 100g") */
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
  thumbnail_uri?: string;
  overall_status: ScanStatus;
  analysis: ScanAnalysisResponse;
}

export interface AppSettings {
  apiKey: string;
  model: string;
  proxyUrl?: string;
  shopeeAffiliateId?: string;
  lazadaAffiliateId?: string;
  autoSpeakResult?: boolean;
  seniorLargeText?: boolean;
}

export type RetailChain =
  | "WinMart"
  | "Co.opmart"
  | "Guardian"
  | "Hasaki"
  | "Con Cưng"
  | "Bách Hóa Xanh";

export type SwapSegment =
  | "sunscreen"
  | "serum_treatment"
  | "cleanser"
  | "moisturizer"
  | "milk_dairy_alt"
  | "snack_noodle_baby"
  | "beverage";

export interface SmartSwapRecommendation {
  id: string;
  name: string;
  brand: string;
  emoji: string;
  segment: SwapSegment;
  priceHint: string;
  retailers: RetailChain[];
  whySafeSummary: string;
  beneficialHighlights: string[];
  shopeeMallUrl: string;
  lazadaMallUrl: string;
}

export type TravelLanguageCode = "th" | "ja" | "ko" | "zh" | "en";

export interface DishProfileWarning {
  profile_id: string;
  profile_name: string;
  status: ScanStatus;
  reason: string;
}

export interface MenuDishAnalysis {
  id: string;
  original_name: string;
  vietnamese_name: string;
  description_vi: string;
  cuisine: string;
  overall_status: ScanStatus;
  hidden_risks: string[];
  order_tip: string;
  profile_warnings: DishProfileWarning[];
}

export interface MenuScanResponse {
  is_readable: boolean;
  unreadable_reason?: string;
  restaurant_cuisine: string;
  dishes: MenuDishAnalysis[];
  duration_ms: number;
  mode: "gemini" | "offline_culinary";
}

// === NHÓM TÍNH NĂNG GIỮ CHÂN MỖI NGÀY: TỦ ĐỒ, TRUY THỦ PHẠM 48H & HỘ CHIẾU DỊ ỨNG ===

export type ShelfCategory = "skincare" | "supplement" | "food_daily";

export type PaoMonthsOption = 1 | 3 | 6 | 12 | 24;

export type PaoHealthStatus =
  | "FRESH"
  | "EXPIRING_SOON"
  | "EXPIRED"
  | "UNOPENED";

export interface ShelfItem {
  id: string;
  profileId: string;
  name: string;
  category: ShelfCategory;
  ingredientsText: string;
  ingredientsList: string[];
  addedAt: string;
  /** Ngày bắt đầu khui/mở nắp lọ sản phẩm (ISO string). Nếu trống = Chưa mở nắp */
  openedAt?: string;
  /** Hạn dùng sau khi mở nắp (Period After Opening): 1M, 3M, 6M, 12M, 24M */
  paoMonths?: PaoMonthsOption;
}

export interface PaoEvaluation {
  status: PaoHealthStatus;
  paoMonths: PaoMonthsOption;
  openedAt?: string;
  expiresAt?: string;
  daysRemaining: number | null;
  remainingPercent: number;
  badgeText: string;
  spoilageWarning?: string;
}

export interface ShelfReminderSettings {
  enabled: boolean;
  morningSkincareHour: number;
  morningSkincareMinute: number;
  nightSkincareHour: number;
  nightSkincareMinute: number;
  supplementRemindersEnabled: boolean;
  paoExpiryAlertsEnabled: boolean;
  lastSyncedCount?: number;
  lastSyncedAt?: string;
}

export interface TodayActionTask {
  taskId: string;
  timeBadge: string;
  title: string;
  subtitle: string;
  category: "skincare" | "supplement";
  items: Array<{
    itemId: string;
    name: string;
    roleNote: string;
    isExpiredPao: boolean;
    isExpiringSoonPao: boolean;
  }>;
  completed: boolean;
}

// === CẢNH BÁO TRÙNG HOẠT CHẤT THUỐC & TƯƠNG KỴ THUỐC – THỰC PHẨM ===

export interface MedicationItem {
  id: string;
  profileId: string;
  brandName: string;
  /** Danh sách hoạt chất gốc chuẩn hóa (VD: ["Paracetamol 500mg", "Caffeine 65mg"]) */
  activeSubstancesText: string;
  dosageNote?: string;
  addedAt: string;
}

export interface DuplicateActiveAlert {
  canonicalGroup: string;
  severity: "RED" | "YELLOW";
  involvedMedications: string[];
  overdoseDanger: string;
  safeAction: string;
}

export interface FoodDrugInteractionAlert {
  id: string;
  medicationName: string;
  activeGroup: string;
  severity: "RED" | "YELLOW";
  conflictingFoodsSummary: string;
  matchedInMyShelf: string[];
  mealTimingRule: string;
  spacingInstruction: string;
}

export interface ProfileDrugContraindication {
  medicationName: string;
  severity: "RED" | "YELLOW";
  reason: string;
}

export interface MedicationAuditReport {
  duplicateAlerts: DuplicateActiveAlert[];
  foodDrugAlerts: FoodDrugInteractionAlert[];
  profileContraindications: ProfileDrugContraindication[];
}

export interface RoutineSlotItem {
  itemId: string;
  name: string;
  roleNote: string;
}

export interface SkincareRoutinePlan {
  morningSteps: RoutineSlotItem[];
  evenNightSteps: RoutineSlotItem[];
  oddNightSteps: RoutineSlotItem[];
  sundayRecoverySteps: RoutineSlotItem[];
  resolvedConflicts: string[];
  safetyTips: string[];
}

export interface SupplementTimeSlot {
  slotKey: "early_morning" | "after_breakfast" | "after_lunch" | "evening";
  timeLabel: string;
  subtitle: string;
  items: RoutineSlotItem[];
}

export interface SupplementSchedulePlan {
  slots: SupplementTimeSlot[];
  absorptionWarnings: string[];
}

export interface ReactionLogEntry {
  id: string;
  profileId: string;
  timestamp: string;
  symptoms: string[];
  consumedProducts: Array<{
    name: string;
    ingredientsList: string[];
  }>;
  notes?: string;
}

export interface SuspectedCulprit {
  ingredientName: string;
  matchedProductsCount: number;
  totalProductsChecked: number;
  occurrenceAcrossLogs: number;
  suspicionScore: number; // 0 - 99%
  knownRiskNote: string;
  alreadyInProfileAllergies: boolean;
}

export interface CommunityBarcodeRecord {
  barcode: string;
  product_name: string;
  product_category: string;
  detected_ingredients: string[];
  ingredients_text: string;
  nutrition_facts?: NutritionFactsData;
  revision: number;
  updated_at: string;
  scan_hits?: number;
}

export type TargetSelection = "ALL_FAMILY" | string;

export type BattleWinner = "A" | "B" | "TIE" | "BOTH_UNSAFE";

export interface BattleSlotInput {
  id: string;
  sourceType: "camera" | "catalog" | "text" | "existing_scan";
  labelHint?: string;
  previewUri?: string;
  base64Data?: string;
  ingredientsText?: string;
  productCategory?: string;
  precomputedAnalysis?: ScanAnalysisResponse;
}

export interface BattleSideSummary {
  analysis: ScanAnalysisResponse;
  thumbnailUri?: string;
  overallStatus: ScanStatus;
  safetyScore: number; // 0 - 100
  redCount: number;
  yellowCount: number;
  beneficialCount: number;
}

export interface BattleComparisonResult {
  winner: BattleWinner;
  headline: string;
  verdictReason: string;
  recommendation: string;
  sideA: BattleSideSummary;
  sideB: BattleSideSummary;
  durationMs: number;
}
