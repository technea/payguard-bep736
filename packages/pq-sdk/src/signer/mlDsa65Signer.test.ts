import assert from "node:assert/strict";
import {
  generateMlDsa65KeyPair,
  signMlDsa65,
  verifyMlDsa65Local,
  signAndPackTier1MlDsa65,
} from "./mlDsa65Signer.ts";

const seed = new Uint8Array(32).fill(0x42);
const keyPair = generateMlDsa65KeyPair(seed);
assert.equal(keyPair.publicKey.byteLength, 1952);
assert.equal(keyPair.secretKey.byteLength, 4032);

const messageHash = new Uint8Array(32).fill(0x7f);
const sig = signMlDsa65(messageHash, keyPair.secretKey);
assert.equal(sig.byteLength, 3309);
assert.equal(verifyMlDsa65Local(keyPair.publicKey, messageHash, sig), true);

// Tampered signature must fail local verification
const tamperedSig = new Uint8Array(sig);
tamperedSig[0] ^= 0xff;
assert.equal(verifyMlDsa65Local(keyPair.publicKey, messageHash, tamperedSig), false);

// Packed BEP-736 0x71 payload must be exactly 5293 bytes
const packed = signAndPackTier1MlDsa65(messageHash, keyPair);
assert.equal(packed.packedPayload.byteLength, 5293);
assert.ok(packed.packedPayloadHex.startsWith("0x"));

console.log("mlDsa65Signer.test.ts: all assertions passed");

