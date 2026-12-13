import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimInitialPasscode,
  isPasscodeConfigured,
  issueSessionToken,
  revokeSessionToken,
  verifySessionToken,
  verifyTeamPasscode,
} from './auth';

test('server-side team passcode setup, verification, and session token lifecycle', () => {
  // Ensure test runs with empty env passcode to exercise scrypt claim flow
  delete process.env.TEAM_ACCESS_CODE;

  assert.equal(isPasscodeConfigured(), false);

  // Rejects short codes
  const tooShort = claimInitialPasscode('123');
  assert.equal(tooShort.ok, false);

  // Claims valid initial code
  const claimed = claimInitialPasscode('SecretTeam#2026');
  assert.equal(claimed.ok, true);
  assert.equal(isPasscodeConfigured(), true);

  // Locks setup after claim
  const secondClaim = claimInitialPasscode('AnotherSecret99');
  assert.equal(secondClaim.ok, false);

  // Verifies correct and rejects incorrect passcode
  assert.equal(verifyTeamPasscode('SecretTeam#2026'), true);
  assert.equal(verifyTeamPasscode('wrong-code'), false);
  assert.equal(verifyTeamPasscode(''), false);

  // Issues, validates, rejects tampered, and revokes Bearer session token
  const token = issueSessionToken();
  assert.equal(verifySessionToken(token), true);
  assert.equal(verifySessionToken(`${token}tampered`), false);
  assert.equal(verifySessionToken(null), false);

  revokeSessionToken(token);
  assert.equal(verifySessionToken(token), false);

  // Environment variable overrides claimed passcode when configured
  process.env.TEAM_ACCESS_CODE = 'EnvOverrideCode#99';
  assert.equal(verifyTeamPasscode('EnvOverrideCode#99'), true);
  assert.equal(verifyTeamPasscode('SecretTeam#2026'), false);
  delete process.env.TEAM_ACCESS_CODE;
});
