import { apiRequest } from './apiClient';

export type NotificationCategory = 'alerts' | 'offers_reviews' | 'management';

export interface AppNotification {
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  description: string;
  time?: string;
  icon: string;
  color: string;
  badgeLabel?: string;
  ctaText?: string;
  ctaIcon?: string;
  actionType?: 'activity' | 'partner_dashboard' | 'admin_dashboard' | 'none';
  activityId?: string | null;
  read: boolean;
  createdAt?: string;
}

interface NotificationsResponse {
  success: boolean;
  notifications: AppNotification[];
  unreadCount: number;
}

export const notificationService = {
  async list(lang: string = 'fr'): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
    const res = await apiRequest<NotificationsResponse>(
      `/notifications?lang=${encodeURIComponent(lang)}`
    );
    return {
      notifications: res.notifications || [],
      unreadCount: res.unreadCount || 0,
    };
  },

  async markAsRead(id: string): Promise<void> {
    await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PATCH',
    });
  },

  async markAllAsRead(): Promise<void> {
    await apiRequest('/notifications/read-all', {
      method: 'PATCH',
    });
  },

  async remove(id: string): Promise<void> {
    await apiRequest(`/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },
};
