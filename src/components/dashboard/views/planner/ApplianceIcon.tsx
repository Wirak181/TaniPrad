import type { ApplianceId } from '@/lib/appliances';
import {
  AcIcon,
  BoilerIcon,
  CarIcon,
  DishIcon,
  DropletsIcon,
  DryerIcon,
  FishIcon,
  FridgeIcon,
  GamepadIcon,
  HeatPumpIcon,
  HeaterIcon,
  HobIcon,
  KettleIcon,
  LampIcon,
  LaptopIcon,
  MicrowaveIcon,
  PlugIcon,
  PumpIcon,
  ShieldIcon,
  TreesIcon,
  TvIcon,
  VacuumIcon,
  WasherIcon,
  WifiIcon,
  ZapIcon,
} from '../../../Icons';

export function ApplianceIcon({
  id,
  size = 18,
}: {
  id: ApplianceId;
  size?: number;
}) {
  switch (id) {
    case 'fridge':
    case 'freezer':
      return <FridgeIcon size={size} />;
    case 'hob':
      return <HobIcon size={size} />;
    case 'oven':
      return <BoilerIcon size={size} />;
    case 'dishwasher':
      return <DishIcon size={size} />;
    case 'kettle':
    case 'coffee_maker':
      return <KettleIcon size={size} />;
    case 'microwave':
      return <MicrowaveIcon size={size} />;
    case 'washer':
      return <WasherIcon size={size} />;
    case 'dryer':
      return <DryerIcon size={size} />;
    case 'floor_heating_mat':
      return <HeaterIcon size={size} />;
    case 'vacuum':
      return <VacuumIcon size={size} />;
    case 'lighting':
      return <LampIcon size={size} />;
    case 'standby':
      return <WifiIcon size={size} />;
    case 'tv':
      return <TvIcon size={size} />;
    case 'home_office':
      return <LaptopIcon size={size} />;
    case 'gaming_pc':
      return <GamepadIcon size={size} />;
    case 'air_purifier':
      return <DryerIcon size={size} />;
    case 'aquarium':
      return <FishIcon size={size} />;
    case 'boiler':
      return <PlugIcon size={size} />;
    case 'instant_water_heater':
      return <ZapIcon size={size} />;
    case 'heat_pump':
      return <HeatPumpIcon size={size} />;
    case 'electric_heating':
      return <HeaterIcon size={size} />;
    case 'space_heater':
      return <HeaterIcon size={size} />;
    case 'ac':
      return <AcIcon size={size} />;
    case 'circulation':
      return <PumpIcon size={size} />;
    case 'water_sewage':
      return <DropletsIcon size={size} />;
    case 'garage_outdoor':
      return <ShieldIcon size={size} />;
    case 'garden_pool':
      return <TreesIcon size={size} />;
    case 'ev':
      return <CarIcon size={size} />;
  }
}
