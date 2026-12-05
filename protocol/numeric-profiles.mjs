// Profile definitions for candidate circuits. Settlement stays in raw base units.
import {uint} from './netlist.mjs';

export const numericProfiles = Object.freeze({
  compact: Object.freeze({bits:16, increment:10_000n}),
  everyday: Object.freeze({bits:32, increment:1n}),
  high: Object.freeze({bits:64, increment:1n}),
});

export function encodeExactAmount(profileName, rawUnits) {
  const profile=Object.hasOwn(numericProfiles,profileName)?numericProfiles[profileName]:undefined;
  if(!profile)throw Error('Unknown numerical profile');
  const raw=uint(rawUnits,256);
  if(raw%profile.increment)throw Error('Amount is not an exact multiple of the policy increment');
  return uint(raw/profile.increment,profile.bits);
}
