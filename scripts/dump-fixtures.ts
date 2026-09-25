import { readFixtures } from '../src/fixture-reader';
for (const [c, f] of Object.entries(readFixtures())) {
  console.log(c, 'controlled=', f.controlled.join(','));
  for (const v of f.variants) console.log('   ', v.name, JSON.stringify(v.props));
}
