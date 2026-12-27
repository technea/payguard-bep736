// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import "../src/PQVerifierLib.sol";
import "../src/IPQVerifierLib.sol";

contract PQVerifierLibTest is Test {
    address internal constant PRECOMPILE_ML_DSA_65 = 0x0000000000000000000000000000000000000071;
    address internal constant PRECOMPILE_SLH_DSA_128s = 0x0000000000000000000000000000000000000072;

    uint256 internal constant ML_DSA_65_LEN = 5293;
    uint256 internal constant SLH_DSA_128S_LEN = 7920;

    function test_VerifyMLDSA65_RevertOnInvalidLength() public {
        bytes memory shortPayload = new bytes(100);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPQVerifierLib.InvalidPayloadLength.selector,
                100,
                ML_DSA_65_LEN,
                ML_DSA_65_LEN
            )
        );
        PQVerifierLib.verifyMLDSA65(shortPayload);
    }

    function test_VerifySLHDSA128s_RevertOnTooShort() public {
        bytes memory shortPayload = new bytes(SLH_DSA_128S_LEN - 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPQVerifierLib.InvalidPayloadLength.selector,
                SLH_DSA_128S_LEN - 1,
                SLH_DSA_128S_LEN,
                SLH_DSA_128S_LEN
            )
        );
        PQVerifierLib.verifySLHDSA128s(shortPayload);
    }

    function test_VerifySLHDSA128s_RevertOnTooLong() public {
        bytes memory longPayload = new bytes(SLH_DSA_128S_LEN + 1);
        vm.expectRevert(
            abi.encodeWithSelector(
                IPQVerifierLib.InvalidPayloadLength.selector,
                SLH_DSA_128S_LEN + 1,
                SLH_DSA_128S_LEN,
                SLH_DSA_128S_LEN
            )
        );
        PQVerifierLib.verifySLHDSA128s(longPayload);
    }

    function test_VerifyMLDSA65_MockedPrecompileSuccess() public {
        bytes memory payload = new bytes(ML_DSA_65_LEN);
        vm.etch(PRECOMPILE_ML_DSA_65, hex"600160005260206000f3");

        bool verified = PQVerifierLib.verifyMLDSA65(payload);
        assertTrue(verified);
    }

    function test_VerifyMLDSA65_MockedPrecompileFailure() public {
        bytes memory payload = new bytes(ML_DSA_65_LEN);
        vm.etch(PRECOMPILE_ML_DSA_65, hex"600060005260206000f3");

        bool verified = PQVerifierLib.verifyMLDSA65(payload);
        assertFalse(verified);
    }

    function test_VerifySLHDSA128s_MockedPrecompileSuccess() public {
        bytes memory payload = new bytes(SLH_DSA_128S_LEN);
        vm.etch(PRECOMPILE_SLH_DSA_128s, hex"600160005260206000f3");

        bool verified = PQVerifierLib.verifySLHDSA128s(payload);
        assertTrue(verified);
    }
}

