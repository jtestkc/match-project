import React, { useState, useEffect, useCallback } from 'react';
import styles from './VibeEnergyBar.module.css';

export interface EnergyState {
  energy: number;
  maxEnergy: number;
  lastRecharge: string;
  isFull: boolean;
  remainingMs: number;
  fraction: number;
}

interface VibeEnergyBarProps {
  userId: string;
  initialEnergy?: number;
  maxEnergy?: number;
  onEnergyUpdate?: (energy: number) => void;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  animated?: boolean;
  /** When true, fetches live energy from the backend API */
  live?: boolean;
}

const VIBE_ENERGY_CONFIG = {
  MAX_ENERGY: 100,
  WARNING_THRESHOLD: 20,
  CRITICAL_THRESHOLD: 5,
};

/** Fetch energy state from the backend API */
async function fetchEnergyState(userId: string): Promise<EnergyState> {
  const res = await fetch(`/api/energy`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });
  
  if (!res.ok) {
    throw new Error(`Failed to fetch energy: ${res.status}`);
  }
  
  const data = await res.json();
  return data.energy;
}

/** Trigger recharge from the backend API */
async function rechargeEnergy(userId: string): Promise<EnergyState> {
  const res = await fetch(`/api/energy/recharge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  
  if (!res.ok) {
    throw new Error(`Failed to recharge: ${res.status}`);
  }
  
  const data = await res.json();
  return data.energy;
}

export const VibeEnergyBar: React.FC<VibeEnergyBarProps> = ({
  userId,
  initialEnergy = 100,
  maxEnergy = VIBE_ENERGY_CONFIG.MAX_ENERGY,
  onEnergyUpdate,
  size = 'md',
  showLabel = true,
  animated = true,
  live = false,
}) => {
  const [energy, setEnergy] = useState<EnergyState>({
    energy: initialEnergy,
    maxEnergy: maxEnergy,
    lastRecharge: new Date().toISOString(),
    isFull: initialEnergy >= maxEnergy,
    remainingMs: 0,
    fraction: initialEnergy / maxEnergy,
  });

  const [isAnimating, setIsAnimating] = useState(false);
  const [loading, setLoading] = useState(false);

  // Live energy fetching from backend API
  useEffect(() => {
    if (!live) return;

    const loadEnergy = async () => {
      setLoading(true);
      try {
        const state = await fetchEnergyState(userId);
        setEnergy(state);
        onEnergyUpdate?.(state.energy);
      } catch (err) {
        console.warn('Failed to fetch energy:', err);
        // Fall back to in-memory recharge logic
      } finally {
        setLoading(false);
      }
    };

    loadEnergy();
    // Poll every 30 seconds
    const interval = setInterval(loadEnergy, 30000);
    return () => clearInterval(interval);
  }, [live, userId, onEnergyUpdate]);

  // Auto-recharge effect (client-side fallback when not using live API)
  useEffect(() => {
    if (live || !energy.isFull) return;

    const interval = setInterval(() => {
      setEnergy(prev => {
        if (prev.energy >= prev.maxEnergy) {
          return { ...prev, isFull: true };
        }
        const newEnergy = Math.min(
          prev.maxEnergy,
          prev.energy + 1
        );
        onEnergyUpdate?.(newEnergy);
        return {
          energy: newEnergy,
          maxEnergy: prev.maxEnergy,
          lastRecharge: new Date().toISOString(),
          isFull: newEnergy >= prev.maxEnergy,
          remainingMs: 0,
          fraction: newEnergy / prev.maxEnergy,
        };
      });
    }, 60000); // 1 minute intervals

    return () => clearInterval(interval);
  }, [energy.isFull, live, onEnergyUpdate]);

  // WebSocket listener for real-time energy updates
  useEffect(() => {
    if (!live) return;

    // Would be enhanced with actual WebSocket connection
    // const ws = new WebSocket(process.env.NEXT_PUBLIC_WS_URL);
    // ws.onmessage = (event) => {
    //   const data = JSON.parse(event.data);
    //   if (data.type === 'ENERGY_UPDATE') {
    //     setEnergy(prev => ({
    //       ...prev,
    //       energy: data.energy.current,
    //       maxEnergy: data.energy.max,
    //       isFull: data.energy.current >= data.energy.max,
    //       fraction: data.energy.current / data.energy.max,
    //     }));
    //   }
    // };
    // return () => ws.close();
  }, [live]);

  const consumeEnergy = useCallback(async (amount: number) => {
    if (live) {
      // When live, we don't consume locally - it's done server-side
      return;
    }

    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 300);
    
    setEnergy(prev => {
      const newEnergy = Math.max(0, prev.energy - amount);
      onEnergyUpdate?.(newEnergy);
      
      return {
        energy: newEnergy,
        maxEnergy: prev.maxEnergy,
        lastRecharge: new Date().toISOString(),
        isFull: newEnergy >= prev.maxEnergy,
        remainingMs: 0,
        fraction: newEnergy / prev.maxEnergy,
      };
    });
  }, [live, onEnergyUpdate]);

  const getEnergyPercentage = () => {
    return Math.round((energy.energy / energy.maxEnergy) * 100);
  };

  const getEnergyColor = () => {
    const percentage = getEnergyPercentage();
    if (percentage <= VIBE_ENERGY_CONFIG.CRITICAL_THRESHOLD) return '#ef4444';
    if (percentage <= VIBE_ENERGY_CONFIG.WARNING_THRESHOLD) return '#f59e0b';
    return '#22c55e';
  };

  const getSizeClass = () => {
    switch(size) {
      case 'sm': return styles.small;
      case 'lg': return styles.large;
      default: return styles.medium;
    }
  };

  return (
    <div className={`${styles.container} ${getSizeClass()}`}>
      {showLabel && (
        <div className={styles.labelContainer}>
          <span className={styles.label}>Vibe Energy</span>
          <span 
            className={styles.value} 
            style={{ color: getEnergyColor() }}
          >
            {energy.energy}/{energy.maxEnergy}
          </span>
          {loading && <span className={styles.loading}>⏳</span>}
        </div>
      )}
      
      <div className={styles.progressWrapper}>
        <div 
          className={`${styles.progressBar} ${isAnimating && animated ? styles.pulse : ''}`}
          style={{
            width: '100%',
            backgroundColor: 'rgba(255,255,255,0.1)',
            borderRadius: '9999px',
            overflow: 'hidden',
          }}
        >
          <div
            className={styles.progressFill}
            style={{
              width: `${getEnergyPercentage()}%`,
              backgroundColor: getEnergyColor(),
              height: '100%',
              transition: 'width 0.5s ease',
              borderRadius: '9999px',
              boxShadow: animated ? `0 0 8px ${getEnergyColor()}` : 'none',
            }}
          />
        </div>
      </div>
      
      {energy.energy <= VIBE_ENERGY_CONFIG.WARNING_THRESHOLD && (
        <div className={styles.warning}>
          {energy.energy <= VIBE_ENERGY_CONFIG.CRITICAL_THRESHOLD 
            ? '⚡ Critical energy - Rest to recharge!' 
            : '⚡ Low energy - Consider resting'}
        </div>
      )}
    </div>
  );
};

export default VibeEnergyBar;
