'use client';

import React, { useEffect, useState } from 'react';
import { VibeEnergyBar } from '@/components/VibeEnergyBar/VibeEnergyBar';
import { useAuth } from '@/components/AuthProvider';
import { useRouter } from 'next/navigation';
import styles from './profile.module.css';

interface UserProfile {
  username: string;
  email: string;
  bio?: string;
  created_at: string;
  vibe_energy: number;
  max_energy: number;
  last_recharge: string;
}

export default function ProfilePage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (user) {
      fetch('/api/user/profile')
        .then(res => res.ok ? res.json() : Promise.reject(new Error('Failed to load profile')))
        .then(data => setProfile(data))
        .catch(err => setError(err.message));
    }
  }, [user]);

  if (loading) {
    return <div className={styles.loading}>Loading profile...</div>;
  }

  if (!user || !profile) {
    if (error) {
      return <div className={styles.error}>Error: {error}</div>;
    }
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Profile</h1>
        <button onClick={logout} className={styles.logoutBtn}>
          Logout
        </button>
      </div>

      <div className={styles.profileInfo}>
        <h2>{profile.username}</h2>
        <p className={styles.email}>{profile.email}</p>
        {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
        <p className={styles.memberSince}>
          Member since: {new Date(profile.created_at).toLocaleDateString()}
        </p>
      </div>

      {/* Vibe Energy Bar */}
      <div className={styles.energySection}>
        <h2>Vibe Energy</h2>
        <VibeEnergyBar
          userId={user.sub}
          initialEnergy={profile.vibe_energy}
          maxEnergy={profile.max_energy}
          onEnergyUpdate={(energy) => {
            console.log('Energy updated:', energy);
          }}
          size="lg"
          showLabel={true}
          animated={true}
        />
      </div>
    </div>
  );
}
