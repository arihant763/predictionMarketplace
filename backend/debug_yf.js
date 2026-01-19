const pkg = require('yahoo-finance2');
console.log('Type of pkg:', typeof pkg);
console.log('Keys of pkg:', Object.keys(pkg));
console.log('pkg.default:', pkg.default);
if (pkg.default) {
  console.log('Type of pkg.default:', typeof pkg.default);
  console.log('Keys of pkg.default:', Object.keys(pkg.default));
}
