// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./IPQVerifierLib.sol";

/// @title PQVerifierLib
/// @author PayGuard Engineering Team
/// @notice Core library for EVM post-quantum signature verification using BNB Chain Hooke Hardfork (BEP-736) precompiles.
library PQVerifierLib {
    // BEP-736 Precompile Addresses
    address internal constant PRECOMPILE_ML_DSA_65 = 0x0000000000000000000000000000000000000071;
    address internal constant PRECOMPILE_SLH_DSA_128s = 0x0000000000000000000000000000000000000072;

    // Payload Constraints (Bytes)
    uint256 internal constant ML_DSA_65_EXPECTED_LEN = 5293;
    uint256 internal constant SLH_DSA_128S_EXPECTED_LEN = 7920;

    // Fixed Gas as per BEP-736 Specification
    uint256 internal constant ML_DSA_65_GAS = 9000;
    uint256 internal constant SLH_DSA_128S_GAS = 30000;

    /// @notice Verifies ML-DSA-65 signature via Precompile 0x71
    function verifyMLDSA65(bytes calldata payload) external view returns (bool verified) {
        // Validation check before invoking precompile
        if (payload.length != ML_DSA_65_EXPECTED_LEN) {
            revert IPQVerifierLib.InvalidPayloadLength(payload.length, ML_DSA_65_EXPECTED_LEN, ML_DSA_65_EXPECTED_LEN);
        }

        assembly {
            let ptr := mload(0x40)
            calldatacopy(ptr, payload.offset, payload.length)
            let success := staticcall(
                gas(),
                PRECOMPILE_ML_DSA_65,
                ptr,
                payload.length,
                ptr,
                0x20
            )

            // Propagate EVM revert if precompile execution fails
            if iszero(success) {
                let retSz := returndatasize()
                returndatacopy(ptr, 0, retSz)
                revert(ptr, retSz)
            }

            verified := mload(ptr)
        }
    }

    /// @notice Verifies SLH-DSA-SHA2-128s signature via Precompile 0x72
    function verifySLHDSA128s(bytes calldata payload) external view returns (bool verified) {
        // Exact BEP-736 length check (7,920 bytes = 32B msg + 32B pubKey + 7856B sig)
        if (payload.length != SLH_DSA_128S_EXPECTED_LEN) {
            revert IPQVerifierLib.InvalidPayloadLength(
                payload.length,
                SLH_DSA_128S_EXPECTED_LEN,
                SLH_DSA_128S_EXPECTED_LEN
            );
        }

        assembly {
            let ptr := mload(0x40)
            calldatacopy(ptr, payload.offset, payload.length)
            let success := staticcall(
                gas(),
                PRECOMPILE_SLH_DSA_128s,
                ptr,
                payload.length,
                ptr,
                0x20
            )

            if iszero(success) {
                let retSz := returndatasize()
                returndatacopy(ptr, 0, retSz)
                revert(ptr, retSz)
            }

            verified := mload(ptr)
        }
    }
}