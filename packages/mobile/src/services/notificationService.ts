/**
 * Dark Psychology Notification Service
 * 
 * Implements interruption and urgency-based notifications to drive re-engagement:
 * - Loss Aversion: "Your energy is decaying"
 * - FOMO: "Someone is waiting for your Spark"
 * - Social Proof: "Your friends are playing"
 * - Urgency: "Match expires in 2 hours"
 */

import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { fetchStreakData, isInactivityWarningState, isEnergyDecayed } from '../lib/energy';
import { apiFetch } from '../lib/auth';

export interface NotificationSchedule {
  type: 'energy_warning' | 'energy_decayed' | 'match_waiting' | 'fomo_golden_hour' | 'streak_reminder';
  title: string;
  body: string;
  data?: Record<string, any>;
  trigger: {
    hour: number;
    minute: number;
  };
}

// Dark Psychology Triggers - when to interrupt users
const NOTIFICATION_TRIGGERS: NotificationSchedule[] = [
  {
    type: 'energy_warning',
    title: '⚡ Energy Alert',
    body: 'Your Vibe Energy is slowly decaying... drop a song before it\'s gone!',
    trigger: { hour: 12, minute: 0 } // Noon - lunch break interruption
  },
  {
    type: 'energy_decayed',
    title: '💀 Lost Energy',
    body: 'You\'ve lost Vibe Energy due to inactivity. The vibe remembers...',
    trigger: { hour: 18, minute: 0 } // Evening - prime usage time
  },
  {
    type: 'match_waiting',
    title: '💌 Someone is Waiting',
    body: 'You have an unmatched Spark! They might be gone soon...',
    trigger: { hour: 20, minute: 0 } // Prime social time
  },
  {
    type: 'fomo_golden_hour',
    title: '🌅 Golden Hour Starts Soon',
    body: 'Special drops available for the next hour only!',
    trigger: { hour: 9, minute: 0 } // Morning engagement
  },
  {
    type: 'streak_reminder',
    title: '🔥 Don\'t Break Your Flow',
    body: 'Keep your streak alive! One tap keeps the magic going.',
    trigger: { hour: 10, minute: 0 } // Mid-morning
  }
];

const STREAK_WARNING_HOURS = 18; // Warn when streak is at risk

async function checkAndScheduleNotifications() {
  try {
    // Check energy state for loss aversion triggers
    const energy = await apiFetch<{ energy: any }>('/api/energy');
    const energyState = energy?.energy;
    
    if (energyState) {
      if (isEnergyDecayed(energyState)) {
        // Immediate notification for severe loss
        scheduleImmediateNotification({
          title: '💀 Energy Lost',
          body: 'Inactivity has claimed your Vibe Energy. Drop one now to rebuild.',
        });
      } else if (isInactivityWarningState(energyState)) {
        // Schedule warning for peak usage later today
        scheduleDelayedNotification({
          title: '⚡ Energy Fading',
          body: 'Your Vibe Energy will start decaying soon. Act now.',
          delayMinutes: 30,
        });
      }
    }
    
    // Check streak status for commitment triggers
    const streak = await fetchStreakData();
    if (streak && streak.consecutiveDays > 2) {
      scheduleDelayedNotification({
        title: '🔥 Streak Alert',
        body: `${streak.consecutiveDays}-day streak at risk! Keep the flow going.`,
        delayMinutes: STREAK_WARNING_HOURS * 60, // Tomorrow morning
      });
    }
    
  } catch (error) {
    console.log('Notification scheduling skipped:', error);
  }
}

async function scheduleImmediateNotification(content: { title: string; body: string; data?: any }) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      data: content.data || {},
      sound: 'default',
    },
    trigger: null, // Immediate
  });
}

async function scheduleDelayedNotification(params: { title: string; body: string; delayMinutes: number }) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: params.title,
      body: params.body,
      sound: 'default',
    },
    trigger: {
      seconds: params.delayMinutes * 60,
    },
  });
}

export async function registerForPushNotificationsAsync() {
  if (!Device.isDevice) {
    console.log('Push notifications only work on physical devices');
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    alert('Enable notifications to never miss a Spark opportunity!');
    return null;
  }

  const token = (await Notifications.getExpoPushTokenAsync()).data;

  // Register with backend
  try {
    await apiFetch('/api/notifications/register', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: token,
        platform: Device.osName
      }),
    });
  } catch (error) {
    console.log('Failed to register push token:', error);
  }

  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('default', {
      name: 'BEAT-Match Notifications',
      description: 'Stay connected with your musical matches',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF2311',
    });
  }

  // Start checking for optimal notification timing
  checkAndScheduleNotifications();
  
  return token;
}

export function getNotificationTriggers() {
  return NOTIFICATION_TRIGGERS;
}

export {
  NOTIFICATION_TRIGGERS,
  checkAndScheduleNotifications
};