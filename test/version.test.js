import test from 'node:test';
import assert from 'node:assert/strict';
import { empreintes, inscrites } from '../outils/version.mjs';
// Sans cela, les téléphones ne verraient pas la nouvelle version
test('sw.js est à jour (sinon : npm run empreintes)', () => assert.deepEqual(inscrites(), empreintes()));
