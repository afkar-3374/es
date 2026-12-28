import type { VehicleKind } from './vehicleModels';

/**
 * Riding a vehicle: the Vehicles component registers how to call your vehicle,
 * get off and honk. (Kept separate so the on-screen buttons don't need the 3D code.)
 */
export const ride = {
  call: (_kind: VehicleKind, _club=false,_horse=false,_trail=false) => {},
  dismount: () => {},
  honk: () => {},
  wheelView: 'cabin' as 'cabin' | 'panorama' | 'wheel',
  view: 'chase' as 'chase' | 'seat' | 'high',
  toggleView: (wheel = false) => {
    if (wheel) {
      ride.wheelView = ride.wheelView === 'cabin' ? 'panorama' : ride.wheelView === 'panorama' ? 'wheel' : 'cabin';
      return;
    }
    ride.view = ride.view === 'chase' ? 'seat' : ride.view === 'seat' ? 'high' : 'chase';
  },
};
