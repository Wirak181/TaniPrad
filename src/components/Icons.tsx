import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BatteryCharging,
  Bot,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  CookingPot,
  Droplets,
  Fish,
  Flame,
  Gamepad2,
  Heater,
  Home,
  Lamp,
  Laptop,
  Map,
  Microwave,
  MinusCircle,
  Plug,
  Printer,
  ReceiptText,
  Refrigerator,
  RotateCcw,
  Search,
  Share2,
  Shield,
  SlidersHorizontal,
  Snowflake,
  Sun,
  Thermometer,
  Trees,
  TrendingDown,
  Tv,
  Utensils,
  WashingMachine,
  Waves,
  Wifi,
  Wind,
  X,
  Zap,
} from 'lucide-react';

export interface IconProps {
  size?: number;
  className?: string;
}

const STROKE = 1.75;

export function WasherIcon({ size = 18, className }: IconProps) {
  return <WashingMachine size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function DishIcon({ size = 18, className }: IconProps) {
  return <Utensils size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function BatteryIcon({ size = 18, className }: IconProps) {
  return <BatteryCharging size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function SolarIcon({ size = 18, className }: IconProps) {
  return <Sun size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function CarIcon({ size = 18, className }: IconProps) {
  return <Car size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function PrinterIcon({ size = 16, className }: IconProps) {
  return <Printer size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ShareIcon({ size = 16, className }: IconProps) {
  return <Share2 size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ChartIcon({ size = 18, className }: IconProps) {
  return <BarChart3 size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function HomeIcon({ size = 18, className }: IconProps) {
  return <Home size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function MapIcon({ size = 18, className }: IconProps) {
  return <Map size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ReceiptIcon({ size = 18, className }: IconProps) {
  return <ReceiptText size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function DryerIcon({ size = 18, className }: IconProps) {
  return <Wind size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function BoilerIcon({ size = 18, className }: IconProps) {
  return <Flame size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function HeatPumpIcon({ size = 18, className }: IconProps) {
  return <Thermometer size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function AcIcon({ size = 18, className }: IconProps) {
  return <Snowflake size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ChevronDownIcon({ size = 16, className }: IconProps) {
  return <ChevronDown size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ChevronLeftIcon({ size = 16, className }: IconProps) {
  return <ChevronLeft size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ChevronRightIcon({ size = 16, className }: IconProps) {
  return <ChevronRight size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ArrowRightIcon({ size = 14, className }: IconProps) {
  return <ArrowRight size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function SlidersIcon({ size = 16, className }: IconProps) {
  return <SlidersHorizontal size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function TrendDownIcon({ size = 14, className }: IconProps) {
  return <TrendingDown size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function MinusCircleIcon({ size = 14, className }: IconProps) {
  return <MinusCircle size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function AlertTriangleIcon({ size = 14, className }: IconProps) {
  return <AlertTriangle size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function FridgeIcon({ size = 18, className }: IconProps) {
  return <Refrigerator size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function WifiIcon({ size = 18, className }: IconProps) {
  return <Wifi size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function HobIcon({ size = 18, className }: IconProps) {
  return <CookingPot size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function KettleIcon({ size = 18, className }: IconProps) {
  return <Coffee size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function TvIcon({ size = 18, className }: IconProps) {
  return <Tv size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function HeaterIcon({ size = 18, className }: IconProps) {
  return <Heater size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function PumpIcon({ size = 18, className }: IconProps) {
  return <Waves size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function PlugIcon({ size = 18, className }: IconProps) {
  return <Plug size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function UndoIcon({ size = 14, className }: IconProps) {
  return <RotateCcw size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function SearchIcon({ size = 16, className }: IconProps) {
  return <Search size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function CheckIcon({ size = 12, className }: IconProps) {
  return <Check size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function CloseIcon({ size = 14, className }: IconProps) {
  return <X size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ArrowLeftIcon({ size = 14, className }: IconProps) {
  return <ArrowLeft size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function LampIcon({ size = 18, className }: IconProps) {
  return <Lamp size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function MicrowaveIcon({ size = 18, className }: IconProps) {
  return <Microwave size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function LaptopIcon({ size = 18, className }: IconProps) {
  return <Laptop size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function GamepadIcon({ size = 18, className }: IconProps) {
  return <Gamepad2 size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function VacuumIcon({ size = 18, className }: IconProps) {
  return <Bot size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function FishIcon({ size = 18, className }: IconProps) {
  return <Fish size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function DropletsIcon({ size = 18, className }: IconProps) {
  return <Droplets size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ShieldIcon({ size = 18, className }: IconProps) {
  return <Shield size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function TreesIcon({ size = 18, className }: IconProps) {
  return <Trees size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}

export function ZapIcon({ size = 18, className }: IconProps) {
  return <Zap size={size} strokeWidth={STROKE} className={className} aria-hidden="true" />;
}
