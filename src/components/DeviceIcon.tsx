import React from 'react';
import {
  AirVent,
  Fan,
  Lightbulb,
  Projector,
  Router,
  Speaker,
  Tv,
} from 'lucide-react';
import type { DeviceCategory } from '../types/remote';

interface DeviceIconProps {
  category: DeviceCategory;
  className?: string;
}

export const DeviceIcon: React.FC<DeviceIconProps> = ({ category, className = 'w-5 h-5' }) => {
  switch (category) {
    case 'tv':
      return <Tv className={className} />;
    case 'ac':
      return <AirVent className={className} />;
    case 'fan':
      return <Fan className={className} />;
    case 'light':
      return <Lightbulb className={className} />;
    case 'audio':
      return <Speaker className={className} />;
    case 'projector':
      return <Projector className={className} />;
    case 'stb':
      return <Router className={className} />;
  }
};
