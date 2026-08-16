const { execSync } = require('child_process');
const path = require('path');

console.log('\n==================================================');
console.log('  RUNNING COMPLETE BACKEND AUTOMATED TEST SUITE   ');
console.log('==================================================\n');

try {
  console.log('>>> [Suite 1/4] Running Authentication Tests...');
  execSync('node tests/auth.test.js', {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
  });

  console.log('\n>>> [Suite 2/4] Running Transaction Tests...');
  execSync('node tests/transaction.test.js', {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
  });

  console.log('\n>>> [Suite 3/4] Running Market Data Tests...');
  execSync('node tests/market.test.js', {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
  });

  console.log('\n>>> [Suite 4/4] Running Portfolio Calculation Tests...');
  execSync('node tests/portfolio.test.js', {
    cwd: path.join(__dirname, '..'),
    stdio: 'inherit',
  });

  console.log('\n==================================================');
  console.log('  SUCCESS: ALL SUITES PASSED CLEANLY (100%)       ');
  console.log('==================================================\n');
} catch (error) {
  console.error('\nTest Suite Execution Failed!');
  process.exit(1);
}
