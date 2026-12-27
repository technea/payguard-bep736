// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IPQVerifierLib
/// @notice Interface and custom errors for PQVerifierLib (BEP-736 post-quantum signature verification).
interface IPQVerifierLib {
    error InvalidPayloadLength(uint256 actual, uint256 minExpected, uint256 maxExpected);

    function verifyMLDSA65(bytes calldata payload) external view returns (bool verified);

    function verifySLHDSA128s(bytes calldata payload) external view returns (bool verified);
}
