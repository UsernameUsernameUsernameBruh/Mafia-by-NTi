import React from 'react';
import {
  Coins,
  Cpu,
  Crosshair,
  Crown,
  Dices,
  Droplets,
  EyeOff,
  Flame,
  HeartPulse,
  Search,
  Skull,
  Sparkles,
  Swords,
  User,
  Zap,
} from 'lucide-react';
import type { RoleId } from '../types/game';

interface RoleIconProps {
  role: RoleId;
  className?: string;
  style?: React.CSSProperties;
}

export const RoleIcon: React.FC<RoleIconProps> = ({ role, className = 'w-4 h-4', style }) => {
  switch (role) {
    case 'cop':
      return <Search className={className} style={style} />;
    case 'doc':
      return <HeartPulse className={className} style={style} />;
    case 'siren':
      return <Sparkles className={className} style={style} />;
    case 'hacker':
      return <Cpu className={className} style={style} />;
    case 'gambler':
      return <Dices className={className} style={style} />;
    case 'mafia':
      return <Skull className={className} style={style} />;
    case 'cleaner':
      return <EyeOff className={className} style={style} />;
    case 'daredevil':
      return <Crosshair className={className} style={style} />;
    case 'jester':
      return <Crown className={className} style={style} />;
    case 'burner':
      return <Flame className={className} style={style} />;
    case 'fire_goose':
      return <Zap className={className} style={style} />;
    case 'soaker':
      return <Droplets className={className} style={style} />;
    case 'murder':
      return <Swords className={className} style={style} />;
    case 'reviver':
      return <Coins className={className} style={style} />;
    case 'city_guy':
    default:
      return <User className={className} style={style} />;
  }
};
