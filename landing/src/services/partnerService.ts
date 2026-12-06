import { apiRequest } from './apiClient';

export type PartnerTier = 'standard' | 'pro' | 'premium';

export interface PartnerActivity {
  _id: string;
  name: string;
  category: string;
  type?: 'activity' | 'restaurant' | 'cafe' | 'other';
  city: string;
  address?: string;
  locationName?: string;
  mapsUrl?: string;
  price: number;
  description?: string;
  imageUrl?: string;
  photos?: string[];
  coordinates?: { latitude: number; longitude: number };
  menuImageUrl?: string;
  menuUrl?: string;
  menu?: {
    sections?: Array<{
      id: string;
      title: string;
      items: Array<{
        id: string;
        name: string;
        price: number;
        description?: string;
        photo?: string;
      }>;
    }>;
  };
  instagram?: string;
  tiktok?: string;
  district?: string | null;
  priceMin?: number | null;
  priceMax?: number | null;
  priceUnit?: 'person' | 'item' | 'activity' | null;
  parkingAccess?: 'easy' | 'limited' | 'none' | null;
  wifiQuality?: 'poor' | 'fair' | 'good' | 'excellent' | null;
  powerOutlets?: boolean | null;
  noiseLevel?: 'low' | 'moderate' | 'high' | null;
  familyFriendly?: boolean | null;
  kidsArea?: boolean | null;
  smokeFree?: boolean | null;
  sportsBroadcast?: boolean | null;
  liveMusic?: boolean | null;
  sportTypes?: string[];
  amenities?: string[];
  phone?: string;
  whatsapp?: string;
  rating?: number;
  reviewsCount?: number;
  isApproved?: boolean;
  analytics?: {
    viewsCount?: number; whatsappClicks?: number; phoneClicks?: number; mapsClicks?: number;
    viewsCount30d?: number; whatsappClicks30d?: number; phoneClicks30d?: number; mapsClicks30d?: number;
  };
  hasPowerBackup?: boolean;
  loyaltyProgram?: {
    isActive?: boolean;
    requiredStamps?: number;
    rewardType?: 'free' | 'discount' | 'gift';
    rewardDiscountPercent?: number;
    rewardLabel?: string;
  };
  powerBackupMode?: boolean;
  hasAirConditioning?: boolean;
  openingTime?: string;
  closingTime?: string;
  openDays?: string[];
  promotion?: {
    isPromo?: boolean;
    promoType?: 'all' | 'item';
    discountPercent?: number;
    targetItem?: string;
    promoLabel?: string;
    validUntil?: string;
  };
  events?: Array<{
    _id?: string;
    title: string;
    image?: string;
    date?: string;
    time?: string;
    description?: string;
    category?: string;
    price?: number;
    startDate?: string;
    endDate?: string;
  }>;
}

export type PartnerActivityInput = Omit<PartnerActivity, '_id' | 'rating' | 'reviewsCount' | 'isApproved' | 'promotion' | 'events'>;

export interface PartnerDashboardData {
  success: boolean;
  count: number;
  partnerTier?: PartnerTier;
  stats: {
    total: number;
    approved: number;
    pending: number;
    totalReviews: number;
    averageRating: number;
  };
  activities: PartnerActivity[];
}

async function uploadImage(file: File, messages: { invalidType: string; tooLarge: string; readFailed: string; invalidImage: string }): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error(messages.invalidType);
  }
  if (file.size > 5 * 1024 * 1024) throw new Error(messages.tooLarge);
  const image = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(messages.readFailed));
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error(messages.invalidImage));
    reader.readAsDataURL(file);
  });
  const response = await apiRequest<{ url: string }>('/upload/image', {
    method: 'POST',
    body: JSON.stringify({ image, folder: 'activities' }),
  });
  return response.url;
}

export const partnerService = {
  dashboard: () => apiRequest<PartnerDashboardData>('/activities/partner/my-activities'),
  systemStatus: () => apiRequest<{ electricityAlertActive: boolean }>('/activities/system-status'),
  createActivity: (input: PartnerActivityInput) => apiRequest<{ activity: PartnerActivity }>('/activities', {
    method: 'POST', body: JSON.stringify(input),
  }),
  updateActivity: (id: string, input: Partial<PartnerActivityInput>) => apiRequest<{ activity: PartnerActivity }>(`/activities/${encodeURIComponent(id)}`, {
    method: 'PUT', body: JSON.stringify(input),
  }),
  deleteActivity: (id: string) => apiRequest<{ success: boolean }>(`/activities/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setPowerMode: (id: string, powerBackupMode: boolean) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/power-mode`, {
    method: 'PATCH', body: JSON.stringify({ powerBackupMode }),
  }),
  setPromotion: (id: string, input: NonNullable<PartnerActivity['promotion']>) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/promotion`, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  deletePromotion: (id: string) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/promotion`, { method: 'DELETE' }),
  addEvent: (id: string, input: NonNullable<PartnerActivity['events']>[number]) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/events`, {
    method: 'POST', body: JSON.stringify(input),
  }),
  updateEvent: (id: string, eventId: string, input: Partial<NonNullable<PartnerActivity['events']>[number]>) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`, {
    method: 'PUT', body: JSON.stringify(input),
  }),
  deleteEvent: (id: string, eventId: string) => apiRequest<{ activity: PartnerActivity }>(`/activities/partner/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' }),
  saveLoyaltyProgram: (id: string, payload: { isActive: boolean; requiredStamps: number; rewardType: 'free' | 'discount' | 'gift'; rewardDiscountPercent: number; rewardLabel: string; cashierPin?: string }) => apiRequest<{ loyaltyProgram: NonNullable<PartnerActivity['loyaltyProgram']> }>(`/loyalty/partner/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  stampCustomer: (activityId: string, customerQuery: string, action: 'stamp' | 'redeem') => apiRequest<{ message: string; customerName: string; card: { stampsCount: number }; requiredStamps: number; rewardReady: boolean }>('/loyalty/partner/stamp-customer', { method: 'POST', body: JSON.stringify({ activityId, customerQuery, action }) }),
  pushQuota: () => apiRequest<{ quota: PartnerPushQuota }>('/partner/campaigns/push/quota').then((response) => response.quota),
  sendPushCampaign: (input: PartnerPushCampaignInput) => apiRequest<PartnerPushCampaignResponse>('/partner/campaigns/push', { method: 'POST', body: JSON.stringify(input) }),
  uploadImage,
};

export interface PartnerPushQuota {
  tier: PartnerTier;
  monthlyAllowed: number;
  usedThisMonth: number;
  remainingQuota: number;
  canSend: boolean;
  history: Array<{ sentAt: string; title: string; campaignType: string; audienceCount: number }>;
}

export interface PartnerPushCampaignInput {
  title: string;
  body: string;
  campaignType: 'geo_proximity' | 'event' | 'promo';
  activityId?: string | null;
}

export interface PartnerPushCampaignResponse {
  success: boolean;
  deliveredPushCount: number;
  audienceCount: number;
}
