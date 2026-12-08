import {
  Briefcase,
  Car,
  Cog,
  Cpu,
  FlaskConical,
  HeartHandshake,
  LayoutGrid,
  Zap,
} from 'lucide-react-native';
import type { FacultyId } from '../../data/faculties';

interface FacultyIconProps {
  facultyId: FacultyId | 'all';
  size?: number;
  color: string;
  strokeWidth?: number;
}

/**
 * Renders the dedicated small icon for each HS Esslingen faculty (or `'all'`).
 */
export function FacultyIcon({
  facultyId,
  size = 15,
  color,
  strokeWidth = 2.2,
}: FacultyIconProps) {
  switch (facultyId) {
    case 'an':
      return <FlaskConical size={size} color={color} strokeWidth={strokeWidth} />;
    case 'eg':
      return <Zap size={size} color={color} strokeWidth={strokeWidth} />;
    case 'ms':
      return <Cog size={size} color={color} strokeWidth={strokeWidth} />;
    case 'mt':
      return <Car size={size} color={color} strokeWidth={strokeWidth} />;
    case 'wt':
      return <Briefcase size={size} color={color} strokeWidth={strokeWidth} />;
    case 'it':
      return <Cpu size={size} color={color} strokeWidth={strokeWidth} />;
    case 'sp':
      return <HeartHandshake size={size} color={color} strokeWidth={strokeWidth} />;
    case 'all':
    default:
      return <LayoutGrid size={size} color={color} strokeWidth={strokeWidth} />;
  }
}
