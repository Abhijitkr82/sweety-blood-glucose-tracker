// End-to-end API check. Start the server first (npm run dev), then run: npm run test:api
// It creates two throwaway users with random emails and prints PASS / FAIL for each check.
require('dotenv').config();
const { todayString, addDays, firstDayOfMonth, previousMonthRange } = require('../src/dates');

const BASE = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api`;
let passed = 0;
let failed = 0;

function check(name, condition, details) {
  if (condition) {
    passed++;
    console.log(`PASS  ${name}`);
  } else {
    failed++;
    console.log(`FAIL  ${name}${details ? ' -> ' + JSON.stringify(details) : ''}`);
  }
}

async function call(method, path, token, body) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  const stamp = Date.now();
  const testDate = addDays(todayString(), -2);
  const lastMonthDate = previousMonthRange(testDate).start;

  const health = await call('GET', '/health');
  check('Health check responds', health.status === 200, health);

  // ---- Authentication ----
  const emailA = `a${stamp}@test.local`;
  const emailB = `b${stamp}@test.local`;
  const signupA = await call('POST', '/auth/signup', null, { name: 'Test A', email: emailA, password: 'password123' });
  check('Signup works and returns a token', signupA.status === 201 && !!signupA.data.token, signupA);
  const dup = await call('POST', '/auth/signup', null, { name: 'Test A', email: emailA, password: 'password123' });
  check('Duplicate email is rejected (409)', dup.status === 409, dup);
  const shortPw = await call('POST', '/auth/signup', null, { name: 'X', email: `c${stamp}@test.local`, password: 'short' });
  check('Short password is rejected (400)', shortPw.status === 400, shortPw);
  const badLogin = await call('POST', '/auth/login', null, { email: emailA, password: 'wrong-password' });
  check('Wrong password is rejected (401)', badLogin.status === 401, badLogin);
  const login = await call('POST', '/auth/login', null, { email: emailA, password: 'password123' });
  check('Login works', login.status === 200 && !!login.data.token, login);
  const tokenA = login.data.token;

  const noToken = await call('GET', `/readings?date=${testDate}`);
  check('Readings without a token are rejected (401)', noToken.status === 401, noToken);
  const badToken = await call('GET', `/readings?date=${testDate}`, 'not-a-real-token');
  check('Readings with a bad token are rejected (401)', badToken.status === 401, badToken);

  // ---- Reading validation ----
  const post = (token, body) => call('POST', '/readings', token, body);
  const first = await post(tokenA, { reading_date: testDate, slot: 'morning', value: 101 });
  check('Add reading works (201)', first.status === 201 && first.data.reading.value === 101, first);
  const readingId = first.data && first.data.reading && first.data.reading.id;

  const dupSlot = await post(tokenA, { reading_date: testDate, slot: 'morning', value: 110 });
  check('Second reading for the same slot/day is rejected (409)', dupSlot.status === 409, dupSlot);
  check('Value 39 is rejected', (await post(tokenA, { reading_date: testDate, slot: 'after_lunch', value: 39 })).status === 400);
  check('Value 601 is rejected', (await post(tokenA, { reading_date: testDate, slot: 'after_lunch', value: 601 })).status === 400);
  check('Decimal value is rejected', (await post(tokenA, { reading_date: testDate, slot: 'after_lunch', value: 120.5 })).status === 400);
  check('Missing value is rejected', (await post(tokenA, { reading_date: testDate, slot: 'after_lunch' })).status === 400);
  check('Invalid slot is rejected', (await post(tokenA, { reading_date: testDate, slot: 'midnight', value: 100 })).status === 400);
  check('Future date is rejected', (await post(tokenA, { reading_date: addDays(todayString(), 2), slot: 'after_lunch', value: 100 })).status === 400);
  check('Boundary values 40 and 600 are accepted',
    (await post(tokenA, { reading_date: lastMonthDate, slot: 'morning', value: 40 })).status === 201 &&
    (await post(tokenA, { reading_date: lastMonthDate, slot: 'after_dinner', value: 600 })).status === 201);

  // user_id sent by the client must be ignored
  const emailBSignup = await call('POST', '/auth/signup', null, { name: 'Test B', email: emailB, password: 'password123' });
  const tokenB = emailBSignup.data.token;
  const spoof = await post(tokenA, { reading_date: testDate, slot: 'after_breakfast', value: 140, user_id: emailBSignup.data.user.id });
  check('A user_id in the request body is ignored', spoof.status === 201, spoof);
  const bView = await call('GET', `/readings?date=${testDate}`, tokenB);
  check('User B does not see readings of user A', bView.status === 200 && bView.data.readings.length === 0, bView);

  await post(tokenA, { reading_date: testDate, slot: 'after_lunch', value: 130 });
  await post(tokenA, { reading_date: testDate, slot: 'after_dinner', value: 150 });
  const list = await call('GET', `/readings?date=${testDate}`, tokenA);
  check('View readings returns 4 readings in slot order',
    list.status === 200 && list.data.readings.map((r) => r.slot).join() === 'morning,after_breakfast,after_lunch,after_dinner', list);

  // ---- Reports ----
  const daily = await call('GET', `/reports/daily?date=${testDate}`, tokenA);
  check('Daily report: count 4, highest 150, lowest 101, average 130.3',
    daily.status === 200 && daily.data.summary.count === 4 && daily.data.summary.highest === 150 &&
    daily.data.summary.lowest === 101 && daily.data.summary.average === 130.3 && daily.data.readings.length === 4, daily);
  const mtd = await call('GET', `/reports/month-to-date?date=${testDate}`, tokenA);
  check('Month-to-date report matches', mtd.status === 200 && mtd.data.start_date === firstDayOfMonth(testDate) && mtd.data.summary.count === 4, mtd);
  const prev = await call('GET', `/reports/previous-month?date=${testDate}`, tokenA);
  check('Previous-month report includes the 40 and 600 readings (count 2, average 320)',
    prev.status === 200 && prev.data.summary.count === 2 && prev.data.summary.lowest === 40 &&
    prev.data.summary.highest === 600 && prev.data.summary.average === 320, prev);
  const emptyReport = await call('GET', `/reports/daily?date=${addDays(testDate, -60)}`, tokenA);
  check('Empty report returns count 0 and null stats',
    emptyReport.status === 200 && emptyReport.data.summary.count === 0 && emptyReport.data.summary.highest === null, emptyReport);
  check('Report without a date is rejected', (await call('GET', '/reports/daily', tokenA)).status === 400);

  // ---- Edit and delete ----
  const edit = await call('PUT', `/readings/${readingId}`, tokenA, { reading_date: testDate, slot: 'morning', value: 99 });
  check('Edit reading works', edit.status === 200 && edit.data.reading.value === 99, edit);
  const editClash = await call('PUT', `/readings/${readingId}`, tokenA, { reading_date: testDate, slot: 'after_lunch', value: 99 });
  check('Editing into an occupied slot is rejected (409)', editClash.status === 409, editClash);
  const editBad = await call('PUT', `/readings/${readingId}`, tokenA, { reading_date: testDate, slot: 'morning', value: 700 });
  check('Editing to an invalid value is rejected (400)', editBad.status === 400, editBad);

  // ---- Cross-user protection ----
  const bEdit = await call('PUT', `/readings/${readingId}`, tokenB, { reading_date: testDate, slot: 'morning', value: 120 });
  check("User B cannot edit user A's reading (404)", bEdit.status === 404, bEdit);
  const bDelete = await call('DELETE', `/readings/${readingId}`, tokenB);
  check("User B cannot delete user A's reading (404)", bDelete.status === 404, bDelete);

  const del = await call('DELETE', `/readings/${readingId}`, tokenA);
  check('Owner can delete the reading', del.status === 200, del);
  const delAgain = await call('DELETE', `/readings/${readingId}`, tokenA);
  check('Deleting it again returns 404', delAgain.status === 404, delAgain);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not run the tests. Is the server running?', err.message);
  process.exit(1);
});
